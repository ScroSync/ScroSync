package com.scrosync.integrations;

import com.scrosync.ApiException;
import com.scrosync.integrations.ConnectionService.CompletedKey;
import com.scrosync.integrations.ConnectionService.Connection;
import com.scrosync.integrations.ConnectionService.ProgressState;
import com.scrosync.integrations.ConnectionService.Push;
import com.scrosync.integrations.ConnectionService.SyncReport;
import com.scrosync.sync.CanonicalKeys;
import com.scrosync.sync.ScrobbleService;
import com.scrosync.sync.ScrobbleService.Action;
import com.scrosync.sync.ScrobbleService.Scrobble;
import java.net.URI;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Trakt and SIMKL bridges (official OAuth APIs, allowed by invariant 1). Opt-in per account and only with a client id:
 * the operator's or the user's own. SIMKL is free only for services that earn less than $150 a month, and a new Trakt app
 * lets in only its owner and 16 invited people.
 *
 * <p>Two-way: pulls watched history and episode playback progress, and pushes new completed plays and episode resume
 * points. History is deduplicated per item with the latest watched timestamp winning.
 */
@Component
class TrackerBridge {

    record Start(String type, String userCode, String verificationUrl, String deviceCode, int interval, int expiresIn) {}

    private static final Pattern EPISODE_MARKER = Pattern.compile("^S(\\d{1,9})E(\\d{1,9})$", Pattern.CASE_INSENSITIVE);
    private static final String TRAKT_PAGE_LIMIT = "100";
    /** Trakt tokens live about a day, SIMKL's a week; a sync takes minutes, so an hour left is always enough for one. */
    private static final long REFRESH_BEFORE_SECONDS = 3600;
    /** Plays per request. Each batch is recorded once sent, so a failure repeats one batch at most. */
    private static final int HISTORY_BATCH = 500;
    /** Same rule as ScrobbleService: reports of one title within 5 minutes are one play. */
    private static final Duration SAME_PLAY = Duration.ofMinutes(5);

    private final ConnectionService connections;
    private final ScrobbleService scrobbles;
    private final JsonMapper json;
    private final String traktUrl, traktAuthUrl, traktId, traktSecret, simklUrl, simklId;

    TrackerBridge(ConnectionService connections, ScrobbleService scrobbles, JsonMapper json,
                  @Value("${scrosync.trakt.url:https://api.trakt.tv}") String traktUrl,
                  @Value("${scrosync.trakt.auth-url:https://auth.trakt.tv}") String traktAuthUrl,
                  @Value("${scrosync.trakt.client-id:}") String traktId,
                  @Value("${scrosync.trakt.client-secret:}") String traktSecret,
                  @Value("${scrosync.simkl.url:https://api.simkl.com}") String simklUrl,
                  @Value("${scrosync.simkl.client-id:}") String simklId) {
        this.connections = connections;
        this.scrobbles = scrobbles;
        this.json = json;
        this.traktUrl = traktUrl;
        this.traktAuthUrl = traktAuthUrl;
        this.traktId = traktId;
        this.traktSecret = traktSecret;
        this.simklUrl = simklUrl;
        this.simklId = simklId;
    }

    /** clientId: the user's own app at the tracker, or null to use the server's. */
    Start start(String type, String clientId) {
        return switch (type) {
            case "TRAKT" -> {
                String app = app(clientId, traktId);
                var r = signIn(() -> traktAuth("/oauth/device/code", Map.of("client_id", app)));
                yield new Start(type, r.path("user_code").asString(), r.path("verification_url").asString(), r.path("device_code").asString(),
                        r.path("interval").asInt(5), r.path("expires_in").asInt(600));
            }
            case "SIMKL" -> {
                String app = app(clientId, simklId);
                var r = signIn(() -> simklAuth(app, "/oauth2/device", Map.of("scope", "media:read media:write")));
                yield new Start(type, r.path("user_code").asString(), r.path("verification_uri").asString("https://simkl.com/pin"), r.path("device_code").asString(),
                        r.path("interval").asInt(5), r.path("expires_in").asInt(900));
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "NO_DEVICE_FLOW");
        };
    }

    /** The credentials to store once the user approved the code; empty while pending. */
    Optional<Map<String, Object>> poll(String type, String deviceCode, String clientId) {
        try {
            JsonNode r = signIn(() -> switch (type) {
                case "TRAKT" -> traktAuth("/oauth/device/token", traktApp(app(clientId, traktId), Map.of("code", deviceCode)));
                case "SIMKL" -> simklAuth(app(clientId, simklId), "/oauth2/token", Map.of("grant_type", "urn:ietf:params:oauth:grant-type:device_code", "device_code", deviceCode));
                default -> throw new ApiException(HttpStatus.BAD_REQUEST, "NO_DEVICE_FLOW");
            });
            return credentials(r, clientId);
        } catch (RestClientResponseException e) {
            // Trakt and SIMKL answer 400 while the user has not approved yet, 429 if polled too fast.
            if (e.getStatusCode().value() == 400 || e.getStatusCode().value() == 429 || e.getStatusCode().value() == 404) return Optional.empty();
            throw e;
        }
    }

    /** Adds who we are. New Trakt apps get no client secret, so it is sent only when the server's app has one. */
    private Map<String, String> traktApp(String clientId, Map<String, String> body) {
        var all = new HashMap<>(body);
        all.put("client_id", clientId);
        if (clientId.equals(traktId) && !traktSecret.isBlank()) all.put("client_secret", traktSecret);
        return all;
    }

    private JsonNode traktAuth(String path, Map<String, String> body) {
        return Http.client(traktAuthUrl, Map.of()).post().uri(path).body(body).retrieve().body(JsonNode.class);
    }

    /** SIMKL's sign-in ("AUTH V2") takes forms, not JSON. */
    private JsonNode simklAuth(String clientId, String path, Map<String, String> fields) {
        var form = new LinkedMultiValueMap<String, String>();
        form.add("client_id", clientId);
        fields.forEach(form::add);
        return Http.client(simklUrl, Map.of("User-Agent", "scrosync/1.0")).post().uri(path)
                .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(JsonNode.class);
    }

    /** While the user connects, 401 is about the app: a mistyped client id, or an app type that needs a secret. */
    private static JsonNode signIn(Supplier<JsonNode> request) {
        try {
            return request.get();
        } catch (HttpClientErrorException.Unauthorized e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TRACKER_APP_REJECTED");
        }
    }

    /** What to store. clientId is the user's own app, or null: only that app can renew the sign-in. */
    private static Optional<Map<String, Object>> credentials(JsonNode r, String clientId) {
        String token = text(r, "access_token");
        if (token == null || token.isBlank()) return Optional.empty();
        var creds = new HashMap<String, Object>(Map.of("token", token));
        if (clientId != null) creds.put("clientId", clientId);
        String refresh = text(r, "refresh_token");
        if (refresh != null && !refresh.isBlank()) {
            creds.put("refreshToken", refresh);
            creds.put("expiresAt", Instant.now().getEpochSecond() + r.path("expires_in").asLong(86_400));
        }
        return Optional.of(creds);
    }

    /** Runs under the connection's claim, so two runs never use up the same refresh token. */
    private String token(UUID user, Connection c, JsonNode creds, String app) {
        String refresh = text(creds, "refreshToken");
        // Signed in before refresh tokens were stored: works until the tracker refuses it.
        if (refresh == null || creds.path("expiresAt").asLong(0) - Instant.now().getEpochSecond() > REFRESH_BEFORE_SECONDS) {
            return creds.path("token").asString();
        }
        JsonNode r;
        try {
            r = c.type().equals("SIMKL")
                    ? simklAuth(app, "/oauth2/token", Map.of("grant_type", "refresh_token", "refresh_token", refresh))
                    : traktAuth("/oauth/token", traktApp(app, Map.of("refresh_token", refresh,
                            "redirect_uri", "urn:ietf:wg:oauth:2.0:oob", "grant_type", "refresh_token")));
        } catch (HttpClientErrorException.BadRequest e) {
            throw signInAgain();
        }
        var fresh = credentials(r, text(creds, "clientId")).orElseThrow(() -> new ApiException(HttpStatus.BAD_GATEWAY, "UPSTREAM_ERROR"));
        // The old access token is dead, and Trakt replaced the refresh token as well: store them before anything else can fail.
        connections.saveCredentials(user, c.id(), json.valueToTree(fresh));
        return (String) fresh.get("token");
    }

    /** What a tracker means when it refuses a sign-in with another status than 401. */
    private static HttpClientErrorException signInAgain() {
        return HttpClientErrorException.create(HttpStatus.UNAUTHORIZED, "sign in again", HttpHeaders.EMPTY, new byte[0], null);
    }

    SyncReport sync(UUID user, Connection c, JsonNode creds) {
        String app = firstNonBlank(text(creds, "clientId"), c.type().equals("TRAKT") ? traktId : simklId);
        // The server's app is gone since this user connected.
        if (app.isBlank()) throw signInAgain();
        String token = token(user, c, creds, app);
        RestClient http = Http.patient(c.type().equals("TRAKT")
                ? Http.client(traktUrl, Map.of("Authorization", "Bearer " + token, "trakt-api-version", "2", "trakt-api-key", app))
                : Http.client(simklUrl, Map.of("Authorization", "Bearer " + token, "simkl-api-key", app, "User-Agent", "scrosync/1.0")));
        Map<String, OffsetDateTime> importedLatest = new HashMap<>();
        Map<String, Double> pulledProgress = new HashMap<>();
        List<Scrobble> imports = new ArrayList<>();
        int[] skipped = {0};
        String cursor = null;
        if (c.imports()) {
            cursor = c.type().equals("TRAKT")
                    ? traktPull(http, c, user, imports, importedLatest, pulledProgress, skipped)
                    : simklPull(http, c, app, user, imports, importedLatest, pulledProgress, skipped);
        }
        int imported = apply(user, c, imports);
        connections.recordWatched(c.id(), importedLatest);
        // Last: when the import fails, the next sync has to read the same plays again.
        if (cursor != null) connections.updateCursor(c.id(), cursor);

        int exported = 0;
        if (c.exports()) {
            Map<String, Push> known = connections.pushes(c.id());
            List<CompletedKey> fresh = connections.completedKeys(user).stream()
                    .filter(k -> k.lastWatchedAt() != null && isNewPlay(known.get(k.canonicalKey()), k)).toList();
            exported = history(http, c, app, fresh, skipped);
            for (var p : connections.inProgressEpisodes(user)) {
                if (!isNewProgress(known.get(p.canonicalKey()), p)) continue;
                Double pulled = pulledProgress.get(p.canonicalKey());
                if (pulled == null || Math.abs(pulled - p.progressPct()) >= 2.0) {
                    if (pause(http, c, app, p)) exported++;
                    else skipped[0]++;
                }
                connections.recordPush(c.id(), p.canonicalKey(), "PROGRESS", p.lastWatchedAt());
            }
        }
        return new SyncReport(imported, exported, skipped[0], "OK");
    }

    private int apply(UUID user, Connection c, List<Scrobble> imports) {
        if (!c.imports() || imports.isEmpty()) return 0;
        return (int) scrobbles.apply(user, imports).stream().filter(r -> r.status().equals("RECORDED")).count();
    }

    /**
     * Whether the tracker lacks this play. Compared with what was sent or read before, not with the time of the last
     * sync, because a play can reach ScroSync long after it was watched. A play without an exact time is only new when
     * it cannot be the one the tracker has.
     */
    private static boolean isNewPlay(Push known, CompletedKey play) {
        if (known == null || !known.action().equals("WATCHED") || known.watchedAt() == null) return true;
        return switch (play.precision()) {
            case "exact" -> play.lastWatchedAt().isAfter(known.watchedAt().plus(SAME_PLAY));
            case "day_only" -> !play.lastWatchedAt().isBefore(known.watchedAt().plusDays(1));
            default -> false;
        };
    }

    private static boolean isNewProgress(Push known, ProgressState progress) {
        if (known == null || !known.action().equals("PROGRESS")) return true;
        return progress.lastWatchedAt() != null && (known.watchedAt() == null || progress.lastWatchedAt().isAfter(known.watchedAt()));
    }

    /**
     * Trakt and SIMKL share the /sync/history shape: movies by TMDB id, episodes nested under show -> season. Returns how
     * many plays were sent.
     */
    private int history(RestClient http, Connection c, String simklApp, List<CompletedKey> fresh, int[] skipped) {
        var plays = fresh.stream().filter(k -> {
            var p = CanonicalKeys.parse(k.canonicalKey());
            return p != null && p.scheme().equals("tmdb") && (p.kind().equals("movie") || p.season() != null);
        }).toList();
        skipped[0] += fresh.size() - plays.size();
        for (int i = 0; i < plays.size(); i += HISTORY_BATCH) {
            var batch = plays.subList(i, Math.min(i + HISTORY_BATCH, plays.size()));
            var post = http.post();
            (c.type().equals("TRAKT") ? post.uri("/sync/history") : post.uri(b -> simklUri(b, simklApp, "/sync/history")))
                    .body(historyBody(batch)).retrieve().toBodilessEntity();
            connections.recordWatched(c.id(), batch.stream().collect(Collectors.toMap(CompletedKey::canonicalKey, CompletedKey::lastWatchedAt)));
        }
        return plays.size();
    }

    // ------------------------------------------------------------------ Trakt

    /** Reads the whole history, but only when it changed. Returns the new cursor. */
    private String traktPull(RestClient http, Connection c, UUID user, List<Scrobble> imports, Map<String, OffsetDateTime> importedLatest,
                             Map<String, Double> pulledProgress, int[] skipped) {
        String cursor = traktCursor(http);
        Map<String, Scrobble> latest = new LinkedHashMap<>();
        int pageCount = cursor != null && cursor.equals(c.syncCursor()) ? 0 : 1;
        for (int page = 1; page <= pageCount; page++) {
            int wanted = page;
            ResponseEntity<JsonNode> response = http.get()
                    .uri(b -> b.path("/sync/history").queryParam("page", wanted).queryParam("limit", TRAKT_PAGE_LIMIT).build())
                    .retrieve().toEntity(JsonNode.class);
            String pages = response.getHeaders().getFirst("X-Pagination-Page-Count");
            if (pages != null) {
                try {
                    pageCount = Math.max(pageCount, Integer.parseInt(pages.trim()));
                } catch (NumberFormatException ignored) {
                    // keep current bound
                }
            }
            JsonNode items = response.getBody();
            if (items == null || !items.isArray() || items.isEmpty()) break;
            for (var item : items) {
                String type = text(item, "type");
                OffsetDateTime at = parseTime(text(item, "watched_at"));
                if (type == null) {
                    skipped[0]++;
                    continue;
                }
                if (type.equals("movie")) {
                    JsonNode movie = object(item, "movie");
                    String key = canonical("movie", ids(movie), null, null);
                    if (key == null) {
                        skipped[0]++;
                        continue;
                    }
                    addLatest(latest, new Scrobble("trakt", key, Action.WATCHED, 100.0,
                            at != null ? at : OffsetDateTime.now(), text(movie, "title"), at != null ? "exact" : "unknown"));
                } else if (type.equals("episode")) {
                    JsonNode show = object(item, "show");
                    JsonNode episode = object(item, "episode");
                    String key = canonical("episode", ids(show), intValue(episode, "season"), intValue(episode, "number"));
                    if (key == null) {
                        skipped[0]++;
                        continue;
                    }
                    addLatest(latest, new Scrobble("trakt", key, Action.WATCHED, 100.0,
                            at != null ? at : OffsetDateTime.now(), text(show, "title"), at != null ? "exact" : "unknown"));
                }
            }
        }
        for (var e : latest.entrySet()) {
            imports.add(e.getValue());
            if (e.getValue().at() != null) importedLatest.put(e.getKey(), e.getValue().at());
        }
        try {
            JsonNode playback = http.get().uri(b -> b.path("/sync/playback").queryParam("limit", TRAKT_PAGE_LIMIT).build())
                    .retrieve().body(JsonNode.class);
            if (playback != null && playback.isArray()) {
                for (var item : playback) {
                    if (!"episode".equals(text(item, "type"))) continue;
                    JsonNode show = object(item, "show"), episode = object(item, "episode");
                    Double progress = Webhooks.num(item.get("progress"));
                    String key = canonical("episode", ids(show), intValue(episode, "season"), intValue(episode, "number"));
                    if (key == null || progress == null || scrobbles.completed(user, key)) continue;
                    OffsetDateTime at = parseTime(text(item, "paused_at"));
                    pulledProgress.put(key, progress);
                    imports.add(new Scrobble("trakt", key, Action.PAUSE, progress, at != null ? at : OffsetDateTime.now(),
                            text(show, "title"), at != null ? "exact" : "unknown"));
                }
            }
        } catch (RestClientResponseException e) {
            skipped[0]++;
        }
        return cursor;
    }

    /**
     * When Trakt's watched history last changed, plus today's date for one full read a day in any case. Null when Trakt
     * does not say.
     */
    private static String traktCursor(RestClient http) {
        try {
            JsonNode r = http.get().uri("/sync/last_activities").retrieve().body(JsonNode.class);
            String movies = text(object(r, "movies"), "watched_at"), episodes = text(object(r, "episodes"), "watched_at");
            return movies == null || episodes == null ? null : LocalDate.now(ZoneOffset.UTC) + "|" + movies + "|" + episodes;
        } catch (RestClientResponseException e) {
            return null;
        }
    }

    private Map<String, Object> historyBody(List<CompletedKey> keys) {
        List<Map<String, Object>> movies = new ArrayList<>();
        Map<Integer, Map<Integer, List<Map<String, Object>>>> shows = new TreeMap<>();
        for (var k : keys) {
            var p = CanonicalKeys.parse(k.canonicalKey());
            if (p == null || !p.scheme().equals("tmdb")) continue;
            String at = k.lastWatchedAt().toInstant().toString();
            if (p.kind().equals("movie")) movies.add(Map.of("watched_at", at, "ids", Map.of("tmdb", Integer.parseInt(p.id()))));
            else if (p.season() != null) shows.computeIfAbsent(Integer.parseInt(p.id()), x -> new TreeMap<>())
                    .computeIfAbsent(p.season(), x -> new ArrayList<>()).add(Map.of("number", p.episode(), "watched_at", at));
        }
        List<Map<String, Object>> showBody = new ArrayList<>();
        shows.forEach((id, seasons) -> {
            List<Map<String, Object>> s = new ArrayList<>();
            seasons.forEach((n, eps) -> s.add(Map.of("number", n, "episodes", eps)));
            showBody.add(Map.of("ids", Map.of("tmdb", id), "seasons", s));
        });
        var body = new LinkedHashMap<String, Object>();
        body.put("movies", movies);
        body.put("shows", showBody);
        return body;
    }

    /** False when the tracker does not take this title; it is not offered again until there is newer progress. */
    private boolean pause(RestClient http, Connection c, String simklApp, ProgressState p) {
        var parsed = CanonicalKeys.parse(p.canonicalKey());
        if (parsed == null || parsed.season() == null) return false;
        Map<String, Object> ids = schemeIds(parsed.scheme(), parsed.id());
        if (ids.isEmpty()) return false;
        boolean trakt = c.type().equals("TRAKT");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("progress", p.progressPct());
        body.put("app_version", trakt ? "1.0.0" : "1.0");
        body.put("app_date", LocalDate.now().toString());
        body.put("show", Map.of("ids", ids));
        body.put("episode", Map.of("season", parsed.season(), "number", parsed.episode()));
        try {
            var post = http.post();
            (trakt ? post.uri("/scrobble/pause") : post.uri(b -> simklUri(b, simklApp, "/scrobble/pause"))).body(body).retrieve().toBodilessEntity();
            return true;
        } catch (HttpClientErrorException e) {
            // 401 and 429 are about the account. Anything else is about this title, and would fail the same way every time.
            if (e.getStatusCode().value() == 401 || e.getStatusCode().value() == 429) throw e;
            return false;
        }
    }

    // ------------------------------------------------------------------ SIMKL

    private static URI simklUri(UriBuilder b, String clientId, String path) {
        return b.path(path).queryParam("client_id", clientId).queryParam("app-name", "scrosync").queryParam("app-version", "1.0").build();
    }

    /** Returns the new cursor, or null when nothing changed. */
    private String simklPull(RestClient http, Connection c, String simklApp, UUID user, List<Scrobble> imports,
                             Map<String, OffsetDateTime> importedLatest, Map<String, Double> pulledProgress, int[] skipped) {
        String all = text(http.get().uri(b -> simklUri(b, simklApp, "/sync/activities")).retrieve().body(JsonNode.class), "all");
        if (all == null || all.isBlank() || all.equals(c.syncCursor())) return null;
        Map<String, Scrobble> latest = new LinkedHashMap<>();
        JsonNode root = http.get().uri(b -> {
            b.queryParam("extended", "full").queryParam("episode_watched_at", "yes").queryParam("include_all_episodes", "original");
            if (c.syncCursor() != null && !c.syncCursor().isBlank()) b.queryParam("date_from", c.syncCursor());
            return simklUri(b, simklApp, "/sync/all-items");
        }).retrieve().body(JsonNode.class);
        if (root != null) {
            for (String bucket : List.of("movies", "shows", "anime")) {
                for (var item : flattenBucket(root.get(bucket))) {
                    JsonNode movie = object(item, "movie");
                    JsonNode show = object(item, "show");
                    OffsetDateTime last = parseTime(firstNonBlank(text(item, "last_watched_at"), text(show, "last_watched_at")));
                    if (movie != null || root.has(bucket) && bucket.equals("movies")) {
                        JsonNode media = movie != null ? movie : item;
                        String key = canonical("movie", ids(media), null, null);
                        if (key != null && last != null) {
                            addLatest(latest, new Scrobble("simkl", key, Action.WATCHED, 100.0, last,
                                    text(media, "title"), "exact"));
                        }
                        continue;
                    }
                    if (show == null) continue;
                    boolean anyEpisode = false;
                    JsonNode seasons = item.get("seasons");
                    if (seasons != null && seasons.isArray()) {
                        for (var season : seasons) {
                            Integer seasonNo = intValue(season, "number");
                            JsonNode episodes = season.get("episodes");
                            if (seasonNo == null || episodes == null || !episodes.isArray()) continue;
                            for (var ep : episodes) {
                                Integer epNo = intValue(ep, "number");
                                String key = canonical("episode", ids(show), seasonNo, epNo);
                                if (key == null) continue;
                                OffsetDateTime at = parseTime(text(ep, "watched_at"));
                                if (at == null) at = last;
                                if (at == null) at = OffsetDateTime.now();
                                addLatest(latest, new Scrobble("simkl", key, Action.WATCHED, 100.0, at,
                                        text(show, "title"), text(ep, "watched_at") != null ? "exact" : "unknown"));
                                anyEpisode = true;
                            }
                        }
                    }
                    if (!anyEpisode) {
                        Matcher m = EPISODE_MARKER.matcher(text(item, "last_watched") == null ? "" : text(item, "last_watched").trim());
                        if (m.matches()) {
                            String key = canonical("episode", ids(show), Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)));
                            if (key != null) {
                                addLatest(latest, new Scrobble("simkl", key, Action.WATCHED, 100.0,
                                        last != null ? last : OffsetDateTime.now(), text(show, "title"),
                                        last != null ? "exact" : "unknown"));
                            }
                        }
                    }
                }
            }
        }
        for (var e : latest.entrySet()) {
            imports.add(e.getValue());
            if (e.getValue().at() != null) importedLatest.put(e.getKey(), e.getValue().at());
        }
        try {
            JsonNode playback = http.get().uri(b -> simklUri(b, simklApp, "/sync/playback/episodes")).retrieve().body(JsonNode.class);
            if (playback != null && playback.isArray()) {
                for (var item : playback) {
                    JsonNode show = object(item, "show"), episode = object(item, "episode"), anime = object(item, "anime");
                    JsonNode media = show != null ? show : anime;
                    Double progress = Webhooks.num(item.get("progress"));
                    String key = canonical("episode", ids(media), intValue(episode, "season"), intValue(episode, "number"));
                    if (key == null || progress == null || scrobbles.completed(user, key)) continue;
                    OffsetDateTime at = parseTime(text(item, "paused_at"));
                    pulledProgress.put(key, progress);
                    imports.add(new Scrobble("simkl", key, Action.PAUSE, progress, at != null ? at : OffsetDateTime.now(),
                            text(media, "title"), at != null ? "exact" : "unknown"));
                }
            }
        } catch (RestClientResponseException e) {
            skipped[0]++;
        }
        return all;
    }

    /** Response buckets may be arrays or status-keyed objects of arrays. */
    private static List<JsonNode> flattenBucket(JsonNode bucket) {
        List<JsonNode> out = new ArrayList<>();
        if (bucket == null || bucket.isNull()) return out;
        if (bucket.isArray()) {
            bucket.forEach(out::add);
        } else if (bucket.isObject()) {
            for (var e : bucket.properties()) {
                if (e.getValue().isArray()) e.getValue().forEach(out::add);
                else if (e.getValue().isObject()) flattenBucket(e.getValue()).forEach(out::add);
            }
        }
        return out;
    }

    // ------------------------------------------------------------------ helpers

    private static void addLatest(Map<String, Scrobble> latest, Scrobble candidate) {
        Scrobble current = latest.get(candidate.key());
        if (current == null || (candidate.at() != null && (current.at() == null || candidate.at().isAfter(current.at())))) {
            latest.put(candidate.key(), candidate);
        }
    }

    private static JsonNode object(JsonNode node, String field) {
        if (node == null || !node.isObject()) return null;
        JsonNode value = node.get(field);
        return value != null && value.isObject() ? value : null;
    }

    private static JsonNode ids(JsonNode media) {
        if (media == null) return null;
        JsonNode ids = media.get("ids");
        return ids != null && ids.isObject() ? ids : media;
    }

    private static String text(JsonNode node, String field) {
        if (node == null || !node.isObject()) return null;
        JsonNode value = node.get(field);
        return value == null || value.isNull() ? null : value.asString();
    }

    private static Integer intValue(JsonNode node, String field) {
        if (node == null || !node.isObject()) return null;
        JsonNode value = node.get(field);
        if (value == null || value.isNull()) return null;
        if (value.isNumber()) return value.asInt();
        try {
            return Integer.valueOf(value.asString().trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String canonical(String type, JsonNode ids, Integer season, Integer episode) {
        if (ids == null) return null;
        Integer tmdb = intValue(ids, "tmdb");
        String imdb = MediaServerConnector.imdb(text(ids, "imdb"));
        Integer tvdb = intValue(ids, "tvdb");
        String key = CanonicalKeys.of(type, tmdb, imdb, tvdb, season, episode);
        return CanonicalKeys.parse(key) == null ? null : key;
    }

    private static Map<String, Object> schemeIds(String scheme, String id) {
        return switch (scheme) {
            case "tmdb" -> Map.of("tmdb", Integer.parseInt(id));
            case "imdb" -> Map.of("imdb", id);
            case "tvdb" -> Map.of("tvdb", Integer.parseInt(id));
            default -> Map.of();
        };
    }

    static OffsetDateTime parseTime(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return OffsetDateTime.parse(value);
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static String firstNonBlank(String a, String b) {
        return a != null && !a.isBlank() ? a : b;
    }

    private static String app(String own, String server) {
        String clientId = firstNonBlank(own, server);
        if (clientId.isBlank()) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TRACKER_NOT_CONFIGURED");
        return clientId;
    }
}
