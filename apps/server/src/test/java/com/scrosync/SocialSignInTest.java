package com.scrosync;

import static org.assertj.core.api.Assertions.assertThat;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.ECDSAVerifier;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.net.URI;
import java.net.URLDecoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.interfaces.ECPublicKey;
import java.time.Instant;
import java.util.Arrays;
import java.util.Date;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

class SocialSignInTest extends ApiTest {

    private static final String NONCE = "the-secret-the-app-made";
    private static RSAKey key;

    @BeforeAll
    static void keys() throws Exception {
        key = new RSAKeyGenerator(2048).keyID("k1").generate();
        String published = new JWKSet(key.toPublicJWK()).toString();
        UpstreamStub.route("GET /google/keys", published);
        UpstreamStub.route("GET /apple/keys", published);
    }

    private static String token(RSAKey signer, String provider, String subject, String email, Consumer<JWTClaimsSet.Builder> change) throws Exception {
        boolean google = provider.equals("GOOGLE");
        var claims = new JWTClaimsSet.Builder()
                .issuer(google ? "https://accounts.google.com" : "https://appleid.apple.com")
                .audience(google ? "google-client" : "apple-client")
                .subject(subject).claim("email", email).claim("email_verified", google ? (Object) true : "true")
                .claim("nonce", HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(NONCE.getBytes(StandardCharsets.UTF_8))))
                .issueTime(new Date()).expirationTime(Date.from(Instant.now().plusSeconds(600)));
        change.accept(claims);
        var jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("k1").build(), claims.build());
        jwt.sign(new RSASSASigner(signer));
        return jwt.serialize();
    }

    private static String token(String provider, String subject, String email) throws Exception {
        return token(key, provider, subject, email, c -> {});
    }

    private Res social(String provider, String token, String... password) throws Exception {
        return call("POST", "/api/v1/auth/social", null, password.length == 0
                ? Map.of("provider", provider, "idToken", token, "nonce", NONCE)
                : Map.of("provider", provider, "idToken", token, "nonce", NONCE, "password", password[0]));
    }

    @Test
    void firstSignInMakesAnAccountWithoutAPasswordAndOnlyTheSamePersonDeletesIt() throws Exception {
        String subject = UUID.randomUUID().toString(), email = email();
        assertThat(call("GET", "/api/v1/auth/methods", null, null).body().toString()).isEqualTo("{\"APPLE\":\"apple-client\",\"GOOGLE\":\"google-client\"}");

        var first = social("GOOGLE", token("GOOGLE", subject, email.toUpperCase()));
        assertThat(first.status()).isEqualTo(201);
        String access = first.body().get("accessToken").asString();
        var account = call("GET", "/api/v1/account", access, null).body();
        assertThat(account.get("email").asString()).isEqualTo(email);
        assertThat(account.get("signIn").toString()).isEqualTo("[\"GOOGLE\"]");

        // The provider's id decides, not the email, which can change.
        var again = social("GOOGLE", token("GOOGLE", subject, email()));
        assertThat(again.status()).isEqualTo(200);
        assertThat(again.body().get("userId")).isEqualTo(first.body().get("userId"));
        // The same proven email through Apple is the same person.
        assertThat(social("APPLE", token("APPLE", subject, email)).body().get("userId")).isEqualTo(first.body().get("userId"));

        assertThat(call("POST", "/api/v1/auth/login", null, Map.of("email", email, "password", PASSWORD)).status()).isEqualTo(401);
        assertThat(call("POST", "/api/v1/auth/register", null, Map.of("email", email, "password", PASSWORD)).status()).isEqualTo(409);
        assertThat(call("DELETE", "/api/v1/account", access, Map.of()).status()).isEqualTo(401);
        assertThat(call("DELETE", "/api/v1/account", access, Map.of("password", PASSWORD)).status()).isEqualTo(401);
        String stranger = token("GOOGLE", UUID.randomUUID().toString(), email());
        assertThat(call("DELETE", "/api/v1/account", access, Map.of("provider", "GOOGLE", "idToken", stranger, "nonce", NONCE)).status()).isEqualTo(401);
        String own = token("GOOGLE", subject, email);
        assertThat(call("DELETE", "/api/v1/account", access, Map.of("provider", "GOOGLE", "idToken", own, "nonce", NONCE)).status()).isEqualTo(204);
        assertThat(social("GOOGLE", token("GOOGLE", subject, email)).status()).isEqualTo(201);
    }

    /** The App Store asks for this: https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple */
    @Test
    void deletingAnAccountRevokesTheSignInAtApple() throws Exception {
        UpstreamStub.route("POST /apple/auth/token", "{\"access_token\":\"a\",\"refresh_token\":\"apple-refresh\"}");
        UpstreamStub.route("POST /apple/auth/revoke", "");
        UpstreamStub.REQUESTS.clear();
        assertThat(deleteThroughApple("one-time-code")).isEqualTo(204);

        var exchange = form(UpstreamStub.sent("POST", "/apple/auth/token").getFirst().body());
        assertThat(exchange).containsEntry("grant_type", "authorization_code").containsEntry("code", "one-time-code")
                .containsEntry("client_id", "apple-client").containsEntry("redirect_uri", "http://localhost:" + port + "/api/v1/auth/callback");
        var revoked = form(UpstreamStub.sent("POST", "/apple/auth/revoke").getFirst().body());
        assertThat(revoked).containsEntry("token", "apple-refresh").containsEntry("token_type_hint", "refresh_token").containsEntry("client_id", "apple-client");

        var secret = SignedJWT.parse(revoked.get("client_secret"));
        assertThat(secret.verify(new ECDSAVerifier((ECPublicKey) AppleKey.PAIR.getPublic()))).isTrue();
        assertThat(secret.getHeader().getKeyID()).isEqualTo("apple-key");
        assertThat(secret.getJWTClaimsSet().getIssuer()).isEqualTo("apple-team");
        assertThat(secret.getJWTClaimsSet().getSubject()).isEqualTo("apple-client");
        assertThat(secret.getJWTClaimsSet().getAudience()).containsExactly("https://appleid.apple.com");
        assertThat(secret.getJWTClaimsSet().getExpirationTime()).isAfter(new Date());
    }

    @Test
    void anAccountIsDeletedEvenWhenAppleDoesNotRevoke() throws Exception {
        UpstreamStub.REQUESTS.clear();
        assertThat(deleteThroughApple(null)).isEqualTo(204); // an app from before the code was sent along
        assertThat(UpstreamStub.sent("POST", "/apple/auth/token")).isEmpty();

        UpstreamStub.route("POST /apple/auth/token", "!400 {\"error\":\"invalid_grant\"}");
        assertThat(deleteThroughApple("used-code")).isEqualTo(204);
        UpstreamStub.route("POST /apple/auth/token", "");
        assertThat(deleteThroughApple("one-time-code")).isEqualTo(204);
    }

    /** Signs up, deletes the account with a second sign-in and checks that it is gone. */
    private int deleteThroughApple(String code) throws Exception {
        String subject = UUID.randomUUID().toString(), token = token("APPLE", subject, email());
        var first = social("APPLE", token);
        var body = new HashMap<>(Map.of("provider", "APPLE", "idToken", token, "nonce", NONCE));
        if (code != null) body.put("code", code);
        int status = call("DELETE", "/api/v1/account", first.body().get("accessToken").asString(), body).status();
        assertThat(db.sql("SELECT count(*) FROM users WHERE id = :id").param("id", UUID.fromString(first.body().get("userId").asString()))
                .query(Integer.class).single()).isZero();
        return status;
    }

    private static Map<String, String> form(String body) {
        return Arrays.stream(body.split("&")).map(p -> p.split("=", 2))
                .collect(Collectors.toMap(p -> p[0], p -> URLDecoder.decode(p[1], StandardCharsets.UTF_8)));
    }

    /** Whoever registered the email first may not be its owner, so nothing is linked without the password. */
    @Test
    void anAccountWithAPasswordIsLinkedOnlyWithThatPassword() throws Exception {
        String subject = UUID.randomUUID().toString(), email = email();
        String user = register(email).get("userId").asString();
        String token = token("GOOGLE", subject, email);

        var refused = social("GOOGLE", token);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.body().get("error").asString()).isEqualTo("LINK_NEEDS_PASSWORD");
        assertThat(social("GOOGLE", token, "not the password").status()).isEqualTo(401);
        assertThat(social("GOOGLE", token).status()).isEqualTo(409);

        assertThat(social("GOOGLE", token, PASSWORD).body().get("userId").asString()).isEqualTo(user);
        var linked = social("GOOGLE", token);
        assertThat(linked.status()).isEqualTo(200);
        assertThat(call("GET", "/api/v1/account", linked.body().get("accessToken").asString(), null).body().get("signIn").toString())
                .isEqualTo("[\"PASSWORD\",\"GOOGLE\"]");
    }

    @Test
    void refusesTokensThatProveNothing() throws Exception {
        String s = UUID.randomUUID().toString(), email = email();
        var stranger = new RSAKeyGenerator(2048).keyID("k1").generate();
        assertThat(social("GOOGLE", token(stranger, "GOOGLE", s, email, c -> {})).status()).isEqualTo(401);
        assertThat(social("GOOGLE", token(key, "GOOGLE", s, email, c -> c.audience("another-app"))).status()).isEqualTo(401);
        assertThat(social("GOOGLE", token(key, "GOOGLE", s, email, c -> c.issuer("https://evil.example"))).status()).isEqualTo(401);
        assertThat(social("GOOGLE", token(key, "GOOGLE", s, email, c -> c.expirationTime(Date.from(Instant.now().minusSeconds(600))))).status()).isEqualTo(401);
        assertThat(social("GOOGLE", token(key, "GOOGLE", s, email, c -> c.claim("nonce", NONCE))).status()).isEqualTo(401);
        assertThat(social("GOOGLE", token(key, "GOOGLE", s, email, c -> c.claim("nonce", null))).status()).isEqualTo(401);
        assertThat(social("GOOGLE", token("APPLE", s, email)).status()).isEqualTo(401);
        assertThat(social("GOOGLE", "not-a-token").status()).isEqualTo(401);
        assertThat(social("GOOGLE", token(key, "GOOGLE", s, email, c -> c.claim("email_verified", false))).status()).isEqualTo(403);
        assertThat(social("FACEBOOK", token("GOOGLE", s, email)).status()).isEqualTo(404);
    }

    @Test
    void theProvidersAnswerGoesToTheAppAndNowhereElse() throws Exception {
        assertThat(callback("id_token=a.b.c&state=s1.web")).isEqualTo("http://localhost:8080/login#id_token=a.b.c&state=s1.web");
        assertThat(callback("id_token=a.b.c&state=s1.native")).isEqualTo("scrosync://login#id_token=a.b.c&state=s1.native");
        assertThat(callback("code=c%2F1&id_token=a.b.c&state=s1.native")).isEqualTo("scrosync://login#id_token=a.b.c&code=c%2F1&state=s1.native");
        assertThat(callback("error=access_denied&state=https%3A%2F%2Fevil.example%2F%23.web"))
                .isEqualTo("http://localhost:8080/login#error=access_denied&state=https%3A%2F%2Fevil.example%2F%23.web");
    }

    /** Posted from the provider's own page, so the browser sends that page's origin. */
    private String callback(String form) throws Exception {
        try (var http = HttpClient.newHttpClient()) {
            var r = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/auth/callback"))
                    .header("Content-Type", "application/x-www-form-urlencoded").header("Origin", "https://accounts.google.com")
                    .POST(BodyPublishers.ofString(form)).build(), BodyHandlers.ofString());
            assertThat(r.statusCode()).isEqualTo(303);
            return r.headers().firstValue("Location").orElseThrow();
        }
    }
}
