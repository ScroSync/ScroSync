package com.scrosync.auth;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

/**
 * Tells Apple to forget the sign-in of a deleted account, which the App Store requires. Needs the private key of a "Sign
 * in with Apple" key; without one it does nothing.
 */
@Component
class AppleRevocation {

    private static final Logger log = LoggerFactory.getLogger(AppleRevocation.class);

    private final String clientId;
    private final String teamId;
    private final String keyId;
    private final PrivateKey key;
    private final RestClient apple;

    AppleRevocation(@Value("${scrosync.apple.client-id:}") String clientId, @Value("${scrosync.apple.team-id:}") String teamId,
                    @Value("${scrosync.apple.key-id:}") String keyId, @Value("${scrosync.apple.key-base64:}") String keyBase64,
                    @Value("${scrosync.apple.url:https://appleid.apple.com}") String url) {
        this.clientId = clientId.trim();
        this.teamId = teamId.trim();
        this.keyId = keyId.trim();
        this.key = keyBase64.isBlank() ? null : parse(keyBase64);
        var requests = new JdkClientHttpRequestFactory();
        requests.setReadTimeout(Duration.ofSeconds(10));
        this.apple = RestClient.builder().requestFactory(requests).baseUrl(url).build();
    }

    private static PrivateKey parse(String keyBase64) {
        try {
            String pem = new String(Base64.getDecoder().decode(keyBase64.trim()), StandardCharsets.UTF_8);
            byte[] der = Base64.getMimeDecoder().decode(pem.replaceAll("-----[A-Z ]+-----", ""));
            return KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(der));
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException("scrosync.apple.key-base64 is not the Base64 of Apple's .p8 file", e);
        }
    }

    /**
     * code is Apple's one-time code from the sign-in that confirmed the deletion, redirectUri the address it came back to.
     * The account is already gone, so a failure is only logged.
     */
    void revoke(String code, String redirectUri) {
        if (key == null || code == null) return;
        try {
            var tokens = post("/auth/token", Map.of("grant_type", "authorization_code", "code", code, "redirect_uri", redirectUri))
                    .body(JsonNode.class);
            post("/auth/revoke", Map.of("token", tokens.path("refresh_token").asString(), "token_type_hint", "refresh_token"))
                    .toBodilessEntity();
        } catch (RuntimeException | JOSEException e) {
            log.warn("Apple keeps the sign-in of a deleted account: {}", e.getMessage());
        }
    }

    private RestClient.ResponseSpec post(String path, Map<String, String> fields) throws JOSEException {
        var form = new LinkedMultiValueMap<String, String>();
        form.setAll(fields);
        form.set("client_id", clientId);
        form.set("client_secret", clientSecret());
        return apple.post().uri(path).contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve();
    }

    private String clientSecret() throws JOSEException {
        var now = Instant.now();
        var jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.ES256).keyID(keyId).build(),
                new JWTClaimsSet.Builder().issuer(teamId).subject(clientId).audience("https://appleid.apple.com")
                        .issueTime(Date.from(now)).expirationTime(Date.from(now.plusSeconds(300))).build());
        jwt.sign(new ECDSASigner(key, Curve.P_256));
        return jwt.serialize();
    }
}
