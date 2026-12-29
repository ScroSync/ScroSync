package com.scrosync;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Public liveness probe for platforms and reverse proxies. Contains no user data. */
@RestController
class HealthController {

    private final String revision;

    HealthController(@Value("${scrosync.revision}") String revision) {
        this.revision = revision;
    }

    @GetMapping("/healthz")
    Map<String, String> health() {
        return revision.isEmpty() ? Map.of("status", "ok") : Map.of("status", "ok", "revision", revision);
    }
}
