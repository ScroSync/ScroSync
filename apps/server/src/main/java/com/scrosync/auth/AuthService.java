package com.scrosync.auth;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.scrosync.ApiException;
import com.scrosync.billing.BillingService;
import com.scrosync.crypto.KeyRing;
import com.scrosync.crypto.UserDataKeyService;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class AuthService {

    static final Duration ACCESS_TTL = Duration.ofMinutes(15);
    static final Duration REFRESH_TTL = Duration.ofDays(30);
    static final Duration REUSE_GRACE = Duration.ofSeconds(30);

    /** refreshToken is null when it travels in the HttpOnly cookie instead (web). */
    public record Session(UUID userId, String accessToken, long expiresIn,
                          @JsonInclude(JsonInclude.Include.NON_NULL) String refreshToken) {}

    /** passwordHash is null when the account was made with Google or Apple and no password was set since. */
    private record Credential(UUID id, String passwordHash) {}

    public record Social(Session session, boolean created) {}

    private record StoredRefresh(UUID id, UUID userId, UUID familyId, OffsetDateTime expiresAt, boolean revoked, boolean justRotated) {}

    private final JdbcClient db;
    private final PasswordEncoder passwords;
    private final JwtEncoder jwt;
    /** Checked against for unknown emails so login timing does not reveal which accounts exist. */
    private final String dummyHash;
    private final String registrationMode;
    private final KeyRing keyRing;
    private final UserDataKeyService dataKeys;
    private final BillingService billing;
    private final TransactionTemplate tx;

    AuthService(JdbcClient db, PasswordEncoder passwords, JwtEncoder jwt, KeyRing keyRing, UserDataKeyService dataKeys,
                BillingService billing, TransactionTemplate tx,
                @Value("${scrosync.registration-mode:OPEN}") String registrationMode) {
        this.db = db;
        this.passwords = passwords;
        this.jwt = jwt;
        this.keyRing = keyRing;
        this.dataKeys = dataKeys;
        this.billing = billing;
        this.tx = tx;
        this.dummyHash = passwords.encode(Tokens.random());
        this.registrationMode = registrationMode == null ? "OPEN" : registrationMode.trim().toUpperCase(Locale.ROOT);
        if (!this.registrationMode.equals("OPEN") && !this.registrationMode.equals("CLOSED")) {
            throw new IllegalStateException("scrosync.registration-mode must be OPEN or CLOSED");
        }
    }

    public Session register(String email, String password) {
        requireOpen();
        return create(email, passwords.encode(password), null);
    }

    private void requireOpen() {
        if (registrationMode.equals("CLOSED")) throw new ApiException(HttpStatus.FORBIDDEN, "REGISTRATION_CLOSED");
    }

    /** With a password, or with the Google or Apple identity that signs in instead. */
    private Session create(String email, String passwordHash, SocialSignIn.Identity identity) {
        UUID id = UUID.randomUUID();
        String emailHash = keyRing.emailHash(email);
        // Made before the transaction opens: no database connection waits for the key store.
        var key = dataKeys.newKey(id);
        return tx.execute(status -> {
            int inserted = db.sql("""
                            INSERT INTO users (id, email_hash, email_encrypted, password_hash)
                            VALUES (:id, :hash, :encrypted, :passwordHash)
                            ON CONFLICT (email_hash) DO NOTHING
                            """)
                    .param("id", id).param("hash", emailHash).param("encrypted", dataKeys.encryptEmail(key, email))
                    .param("passwordHash", passwordHash).update();
            if (inserted == 0) throw new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN");
            db.sql("INSERT INTO user_sync_state (user_id) VALUES (:id)").param("id", id).update();
            dataKeys.store(key);
            if (identity != null) link(id, identity);
            return issue(id, 0, UUID.randomUUID(), UUID.randomUUID());
        });
    }

    /**
     * Permanently removes the account and all cascaded data (library, credentials, secrets, tokens). Paid web plans are
     * cancelled first, without a transaction: that waits for the payment provider, and an error there keeps the account.
     */
    public void deleteAccount(UUID userId, String password) {
        var hash = db.sql("SELECT password_hash FROM users WHERE id = :id AND password_hash IS NOT NULL").param("id", userId).query(String.class).optional();
        deleteAccount(userId, password != null && hash.isPresent() && passwords.matches(password, hash.get()));
    }

    /** The same, confirmed by signing in with Google or Apple again. */
    public void deleteAccount(UUID userId, SocialSignIn.Identity identity) {
        deleteAccount(userId, owner(identity).filter(userId::equals).isPresent());
    }

    private void deleteAccount(UUID userId, boolean confirmed) {
        if (!confirmed) throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS");
        billing.endPlans(userId);
        db.sql("DELETE FROM users WHERE id = :id").param("id", userId).update();
    }

    /**
     * Signs in with Google or Apple; created is true for a new account. An account that has a password is only linked
     * together with that password: anyone can register an email without owning it, and would keep a way in.
     */
    public Social social(SocialSignIn.Identity identity, String password) {
        var known = owner(identity);
        if (known.isPresent()) return new Social(open(known.get()), false);
        var credential = credential(identity.email());
        if (credential.isEmpty()) {
            requireOpen();
            return new Social(create(identity.email(), null, identity), true);
        }
        UUID user = credential.get().id();
        if (credential.get().passwordHash() != null && (password == null || password.isEmpty())) {
            throw new ApiException(HttpStatus.CONFLICT, "LINK_NEEDS_PASSWORD");
        }
        Session session = credential.get().passwordHash() == null ? open(user) : login(identity.email(), password);
        link(user, identity);
        return new Social(session, false);
    }

    private Optional<UUID> owner(SocialSignIn.Identity identity) {
        return db.sql("SELECT user_id FROM user_identities WHERE provider = :provider AND subject_hash = :subject")
                .param("provider", identity.provider()).param("subject", keyRing.emailHash(identity.provider() + ":" + identity.subject()))
                .query(UUID.class).optional();
    }

    private void link(UUID user, SocialSignIn.Identity identity) {
        db.sql("INSERT INTO user_identities (provider, subject_hash, user_id) VALUES (:provider, :subject, :user) ON CONFLICT DO NOTHING")
                .param("provider", identity.provider()).param("subject", keyRing.emailHash(identity.provider() + ":" + identity.subject()))
                .param("user", user).update();
    }

    private Session open(UUID user) {
        return tx.execute(status -> {
            long changed = db.sql("SELECT " + PasswordChanges.MICROS + " FROM users WHERE id = :id FOR SHARE").param("id", user).query(Long.class)
                    .optional().orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS"));
            return issue(user, changed, UUID.randomUUID(), UUID.randomUUID());
        });
    }

    private Optional<Credential> credential(String email) {
        return db.sql("SELECT id, password_hash FROM users WHERE email_hash = :emailHash")
                .param("emailHash", keyRing.emailHash(email))
                .query((rs, row) -> new Credential(rs.getObject("id", UUID.class), rs.getString("password_hash"))).optional();
    }

    public Session login(String email, String password) {
        var credential = credential(email);
        boolean ok = passwords.matches(password, credential.map(Credential::passwordHash).orElse(dummyHash));
        if (credential.isEmpty() || !ok) throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS");
        UUID user = credential.get().id();
        return tx.execute(status -> {
            // A password reset may have finished since the check above. The lock makes a later one wait, and then end this session.
            long changed = db.sql("SELECT " + PasswordChanges.MICROS + " FROM users WHERE id = :id AND password_hash = :hash FOR SHARE")
                    .param("id", user).param("hash", credential.get().passwordHash()).query(Long.class).optional()
                    .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS"));
            return issue(user, changed, UUID.randomUUID(), UUID.randomUUID());
        });
    }

    /**
     * Rotates a refresh token. Presenting an already-rotated token means it leaked (or two clients share it):
     * the whole family is revoked, so the attacker's and the victim's copies both die.
     * Exception: within REUSE_GRACE of the rotation, while its successor is unused, the old token gets another
     * successor. A reloaded browser tab cancels the in-flight refresh after the server rotated but before the new
     * cookie landed, and would otherwise sign the user out.
     * noRollbackFor keeps that revocation committed while the 401 propagates.
     */
    @Transactional(noRollbackFor = ApiException.class)
    public Session refresh(String rawToken) {
        // The user row first, then the token, in the order a password reset takes them: the new token is either
        // revoked by the reset or never issued.
        long changed = db.sql("SELECT " + PasswordChanges.MICROS
                        + " FROM users WHERE id = (SELECT user_id FROM refresh_tokens WHERE token_hash = :hash) FOR NO KEY UPDATE")
                .param("hash", Tokens.sha256(rawToken)).query(Long.class).optional()
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN"));
        // FOR UPDATE serializes concurrent use of one token: the loser sees revoked=true and trips reuse detection.
        var token = db.sql("""
                        SELECT t.id, t.user_id, t.family_id, t.expires_at, t.revoked,
                               coalesce(n.created_at > now() - make_interval(secs => :grace) AND NOT n.revoked, false) AS just_rotated
                        FROM refresh_tokens t LEFT JOIN refresh_tokens n ON n.id = t.replaced_by_id
                        WHERE t.token_hash = :hash FOR UPDATE OF t""")
                .param("hash", Tokens.sha256(rawToken)).param("grace", REUSE_GRACE.toSeconds())
                .query((rs, row) -> new StoredRefresh(
                        rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class), rs.getObject("family_id", UUID.class),
                        rs.getObject("expires_at", OffsetDateTime.class), rs.getBoolean("revoked"), rs.getBoolean("just_rotated"))).optional()
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN"));
        if (token.justRotated() && token.expiresAt().isAfter(OffsetDateTime.now())) return issue(token.userId(), changed, token.familyId(), UUID.randomUUID());
        if (token.revoked()) {
            db.sql("UPDATE refresh_tokens SET revoked = true WHERE family_id = :family").param("family", token.familyId()).update();
            throw new ApiException(HttpStatus.UNAUTHORIZED, "TOKEN_REUSE_DETECTED");
        }
        if (token.expiresAt().isBefore(OffsetDateTime.now())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_EXPIRED");
        }
        UUID nextId = UUID.randomUUID();
        db.sql("UPDATE refresh_tokens SET revoked = true, replaced_by_id = :next WHERE id = :id")
                .param("next", nextId).param("id", token.id()).update();
        return issue(token.userId(), changed, token.familyId(), nextId);
    }

    /** Revokes the token's whole family (this device's login). Unknown tokens are ignored. */
    public void logout(String rawToken) {
        db.sql("UPDATE refresh_tokens SET revoked = true WHERE family_id = (SELECT family_id FROM refresh_tokens WHERE token_hash = :hash)")
                .param("hash", Tokens.sha256(rawToken)).update();
    }

    /** Skips rows another request holds, so it never waits and cannot deadlock with a reset or sign-out. */
    @Scheduled(fixedDelay = 3_600_000, initialDelay = 300_000)
    public int purgeExpired() {
        return db.sql("DELETE FROM refresh_tokens WHERE id IN (SELECT id FROM refresh_tokens WHERE expires_at < now() FOR UPDATE SKIP LOCKED)").update();
    }

    private Session issue(UUID userId, long passwordChanged, UUID familyId, UUID tokenId) {
        String refresh = Tokens.random();
        db.sql("INSERT INTO refresh_tokens (id, user_id, token_hash, family_id, expires_at) VALUES (:id, :user, :hash, :family, :expires)")
                .param("id", tokenId).param("user", userId).param("hash", Tokens.sha256(refresh))
                .param("family", familyId).param("expires", OffsetDateTime.now().plus(REFRESH_TTL))
                .update();
        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder()
                .issuer("scrosync").subject(userId.toString())
                .issuedAt(now).expiresAt(now.plus(ACCESS_TTL))
                .claim(PasswordChanges.CLAIM, passwordChanged)
                .build();
        String access = jwt.encode(JwtEncoderParameters.from(claims)).getTokenValue();
        return new Session(userId, access, ACCESS_TTL.toSeconds(), refresh);
    }
}
