package com.scrosync.auth;

import com.scrosync.ApiException;
import com.scrosync.auth.AuthService.Session;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Web clients send {@code X-Client-Type: web} and get the refresh token only as an HttpOnly cookie.
 * Native clients get it in the body and keep it in expo-secure-store.
 */
@RestController
@RequestMapping("/api/v1/auth")
class AuthController {

    static final String COOKIE = "ss_refresh";
    private static final String CLIENT_HEADER = "X-Client-Type";
    private static final String NATIVE_LOGIN = "scrosync://login";

    record Credentials(@NotBlank @Email @Size(max = 320) String email,
                       @NotBlank @Size(min = 8, max = 128) String password) {}

    /** password only links an account that already has one. */
    record SocialRequest(@NotBlank String provider, @NotBlank @Size(max = 4096) String idToken, @NotBlank @Size(max = 128) String nonce,
                         @Size(max = 128) String password) {}

    record RefreshRequest(String refreshToken) {}

    record ForgotRequest(@NotBlank @Email @Size(max = 320) String email) {}

    record ResetRequest(@NotBlank @Size(max = 128) String token, @NotBlank @Size(min = 8, max = 128) String password) {}

    private final AuthService auth;
    private final PasswordResetService resets;
    private final PasswordChanges changes;
    private final SocialSignIn socials;
    private final String appUrl;

    AuthController(AuthService auth, PasswordResetService resets, PasswordChanges changes, SocialSignIn socials,
                   @Value("${scrosync.app-url:}") String appUrl) {
        this.auth = auth;
        this.resets = resets;
        this.changes = changes;
        this.socials = socials;
        this.appUrl = appUrl.trim().replaceAll("/+$", "");
    }

    @PostMapping("/register")
    ResponseEntity<Session> register(@Valid @RequestBody Credentials c, @RequestHeader(value = CLIENT_HEADER, required = false) String client) {
        return respond(HttpStatus.CREATED, auth.register(normalize(c.email()), c.password()), client);
    }

    @PostMapping("/login")
    ResponseEntity<Session> login(@Valid @RequestBody Credentials c, @RequestHeader(value = CLIENT_HEADER, required = false) String client) {
        return respond(HttpStatus.OK, auth.login(normalize(c.email()), c.password()), client);
    }

    /** Which of Google and Apple this server offers, with the public client ids the sign-in page needs. */
    @GetMapping("/methods")
    Map<String, String> methods() {
        return appUrl.isEmpty() ? Map.of() : socials.clientIds();
    }

    @PostMapping("/social")
    ResponseEntity<Session> social(@Valid @RequestBody SocialRequest r, @RequestHeader(value = CLIENT_HEADER, required = false) String client) {
        var result = auth.social(socials.verify(r.provider(), r.idToken(), r.nonce()), r.password());
        return respond(result.created() ? HttpStatus.CREATED : HttpStatus.OK, result.session(), client);
    }

    /**
     * Google and Apple post their answer here, and it goes on to the app after a "#", which no server sees or logs. The
     * app checks state and sends the token to /social; nothing is trusted or stored here.
     */
    @PostMapping(value = "/callback", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    ResponseEntity<Void> callback(@RequestParam(name = "id_token", required = false) String idToken,
                                  @RequestParam(defaultValue = "") String code,
                                  @RequestParam(defaultValue = "") String state,
                                  @RequestParam(defaultValue = "cancelled") String error) {
        if (appUrl.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "SIGN_IN_METHOD_UNAVAILABLE");
        if (state.length() > 200 || error.length() > 200 || code.length() > 512 || (idToken != null && idToken.length() > 4096)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SOCIAL_TOKEN");
        }
        String app = state.endsWith(".native") ? NATIVE_LOGIN : appUrl + "/login";
        String answer = idToken != null ? "id_token=" + encode(idToken) : "error=" + encode(error);
        if (!code.isEmpty()) answer += "&code=" + encode(code);
        return ResponseEntity.status(HttpStatus.SEE_OTHER).location(URI.create(app + "#" + answer + "&state=" + encode(state))).build();
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    @PostMapping("/refresh")
    ResponseEntity<Session> refresh(@RequestBody(required = false) RefreshRequest body,
                                    @CookieValue(value = COOKIE, required = false) String cookie,
                                    @RequestHeader(value = CLIENT_HEADER, required = false) String client) {
        return respond(HttpStatus.OK, auth.refresh(presented(body, cookie)), client);
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(@RequestBody(required = false) RefreshRequest body,
                                @CookieValue(value = COOKIE, required = false) String cookie) {
        auth.logout(presented(body, cookie));
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO).toString()).build();
    }

    /** 202 whether or not the account exists, so the form does not reveal who has one. */
    @PostMapping("/password/forgot")
    ResponseEntity<Void> forgot(@Valid @RequestBody ForgotRequest r) {
        resets.request(normalize(r.email()));
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/password/reset")
    ResponseEntity<Void> reset(@Valid @RequestBody ResetRequest r) {
        resets.reset(r.token(), r.password());
        changes.forget();
        return ResponseEntity.noContent().build();
    }

    private static String presented(RefreshRequest body, String cookie) {
        String token = body != null && body.refreshToken() != null ? body.refreshToken() : cookie;
        if (token == null || token.isBlank()) throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN");
        return token;
    }

    private static ResponseEntity<Session> respond(HttpStatus status, Session s, String client) {
        if (!"web".equals(client)) return ResponseEntity.status(status).body(s);
        return ResponseEntity.status(status)
                .header(HttpHeaders.SET_COOKIE, cookie(s.refreshToken(), AuthService.REFRESH_TTL).toString())
                .body(new Session(s.userId(), s.accessToken(), s.expiresIn(), null));
    }

    private static ResponseCookie cookie(String value, Duration maxAge) {
        return ResponseCookie.from(COOKIE, value)
                .httpOnly(true).secure(true).sameSite("Strict")
                .path("/api/v1/auth").maxAge(maxAge)
                .build();
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
