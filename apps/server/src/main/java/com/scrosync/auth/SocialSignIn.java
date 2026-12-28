package com.scrosync.auth;

import com.scrosync.ApiException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

/**
 * Checks the ID tokens that Google and Apple hand to the app. Only public client ids are needed, no secrets. A provider
 * without a client id is off.
 */
@Component
class SocialSignIn {

    /** subject is the provider's own id of the person; the email can change, the subject cannot. */
    record Identity(String provider, String subject, String email) {}

    private record Provider(String clientId, JwtDecoder tokens) {}

    private final Map<String, Provider> providers = new TreeMap<>();

    SocialSignIn(@Value("${scrosync.google.client-id:}") String googleId,
                 @Value("${scrosync.google.keys-url:https://www.googleapis.com/oauth2/v3/certs}") String googleKeys,
                 @Value("${scrosync.apple.client-id:}") String appleId,
                 @Value("${scrosync.apple.keys-url:https://appleid.apple.com/auth/keys}") String appleKeys) {
        add("GOOGLE", googleId, "https://accounts.google.com", googleKeys);
        add("APPLE", appleId, "https://appleid.apple.com", appleKeys);
    }

    @SuppressWarnings("removal") // Spring Security's decoder takes only RestOperations, and its own default gives up after 0.5 s
    private void add(String name, String clientId, String issuer, String keysUrl) {
        if (clientId.isBlank()) return;
        var requests = new JdkClientHttpRequestFactory();
        requests.setReadTimeout(Duration.ofSeconds(10));
        var decoder = NimbusJwtDecoder.withJwkSetUri(keysUrl).restOperations(new RestTemplate(requests)).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefaultWithIssuer(issuer),
                new JwtClaimValidator<List<String>>(JwtClaimNames.AUD, aud -> aud != null && aud.contains(clientId.trim()))));
        providers.put(name, new Provider(clientId.trim(), decoder));
    }

    /** Provider name to public client id, for the providers that are on. */
    Map<String, String> clientIds() {
        var ids = new TreeMap<String, String>();
        providers.forEach((name, p) -> ids.put(name, p.clientId()));
        return ids;
    }

    /**
     * nonce is the secret the app made before it opened the sign-in page; the token carries only its SHA-256. A token
     * that leaked is useless without it.
     */
    Identity verify(String provider, String idToken, String nonce) {
        Provider p = provider == null ? null : providers.get(provider);
        if (p == null) throw new ApiException(HttpStatus.NOT_FOUND, "SIGN_IN_METHOD_UNAVAILABLE");
        if (idToken == null || nonce == null) throw refused();
        Jwt token;
        try {
            token = p.tokens().decode(idToken);
        } catch (BadJwtException e) {
            throw refused();
        } catch (JwtException e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "UPSTREAM_ERROR");
        }
        String hash = token.getClaimAsString("nonce");
        if (hash == null || !MessageDigest.isEqual(hash.getBytes(StandardCharsets.UTF_8), Tokens.sha256(nonce).getBytes(StandardCharsets.UTF_8))) {
            throw refused();
        }
        String email = token.getClaimAsString("email");
        // Google sends a boolean, Apple sometimes the text "true".
        if (email == null || !"true".equals(String.valueOf(token.getClaims().get("email_verified")))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED");
        }
        return new Identity(provider, token.getSubject(), email.trim().toLowerCase(Locale.ROOT));
    }

    private static ApiException refused() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_SOCIAL_TOKEN");
    }
}
