package com.scrosync.auth;

import com.scrosync.crypto.UserDataKeyService;
import com.scrosync.sync.SyncService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/api/v1/account")
class AccountController {

    /**
     * e2eeSalt seeds the client's Argon2id passphrase KDF; the server never sees the passphrase or key.
     * signIn lists the ways into this account: PASSWORD, GOOGLE, APPLE.
     */
    record Account(UUID id, String email, String privacyMode, byte[] e2eeSalt, List<String> signIn) {}

    private record Stored(String email, byte[] encrypted, String privacyMode, byte[] e2eeSalt, String signIn) {}

    record PrivacyChange(@NotNull @Pattern(regexp = "HYBRID|E2EE") String privacyMode, @Size(min = 16, max = 64) byte[] e2eeSalt) {}

    /** Either the password, or a fresh Google or Apple sign-in. code is what Apple sends along to revoke that sign-in. */
    record DeleteAccount(@Size(max = 128) String password, String provider, @Size(max = 4096) String idToken,
                         @Size(max = 128) String nonce, @Size(max = 512) String code) {}

    private final JdbcClient db;
    private final SyncService sync;
    private final AuthService auth;
    private final UserDataKeyService dataKeys;
    private final SocialSignIn socials;
    private final AppleRevocation apple;

    AccountController(JdbcClient db, SyncService sync, AuthService auth, UserDataKeyService dataKeys, SocialSignIn socials,
                      AppleRevocation apple) {
        this.db = db;
        this.sync = sync;
        this.auth = auth;
        this.dataKeys = dataKeys;
        this.socials = socials;
        this.apple = apple;
    }

    @GetMapping
    Account get(@AuthenticationPrincipal Jwt jwt) {
        UUID userId = UUID.fromString(jwt.getSubject());
        Stored stored = db.sql("""
                        SELECT email, email_encrypted, privacy_mode, e2ee_salt,
                               concat_ws(',', CASE WHEN password_hash IS NOT NULL THEN 'PASSWORD' END,
                                         (SELECT string_agg(provider, ',' ORDER BY provider) FROM user_identities WHERE user_id = users.id)) AS sign_in
                        FROM users WHERE id = :id""")
                .param("id", userId)
                .query((rs, row) -> new Stored(rs.getString("email"), rs.getBytes("email_encrypted"),
                        rs.getString("privacy_mode"), rs.getBytes("e2ee_salt"), rs.getString("sign_in"))).single();
        // Decrypting takes a connection of its own, so the one above must be back in the pool first.
        String email = stored.encrypted() != null ? dataKeys.decryptEmail(userId, stored.encrypted()) : stored.email();
        return new Account(userId, email, stored.privacyMode(), stored.e2eeSalt(), List.of(stored.signIn().split(",")));
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DeleteAccount body) {
        UUID userId = UUID.fromString(jwt.getSubject());
        if (body.provider() == null) {
            auth.deleteAccount(userId, body.password());
            return;
        }
        auth.deleteAccount(userId, socials.verify(body.provider(), body.idToken(), body.nonce()));
        if (body.provider().equals("APPLE")) {
            apple.revoke(body.code(), ServletUriComponentsBuilder.fromCurrentContextPath().path("/api/v1/auth/callback").toUriString());
        }
    }

    @PutMapping("/privacy")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void changePrivacy(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PrivacyChange c) {
        sync.changePrivacyMode(UUID.fromString(jwt.getSubject()), c.privacyMode(), c.e2eeSalt());
    }
}
