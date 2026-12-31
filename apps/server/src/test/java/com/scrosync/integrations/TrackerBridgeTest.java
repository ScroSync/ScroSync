package com.scrosync.integrations;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.scrosync.ApiException;
import com.scrosync.integrations.ConnectionService.Connection;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.HttpClientErrorException;
import tools.jackson.databind.json.JsonMapper;

/** A server without its own tracker apps, like the hosted one. */
class TrackerBridgeTest {

    private final JsonMapper json = JsonMapper.builder().build();
    private final TrackerBridge trackers = new TrackerBridge(null, null, json, "", "", "", "", "", "");

    @Test
    void asksForTheUsersOwnApp() {
        for (String type : new String[] {"TRAKT", "SIMKL"}) {
            assertThatThrownBy(() -> trackers.start(type, null)).isInstanceOf(ApiException.class).hasMessage("TRACKER_NOT_CONFIGURED");
        }
    }

    @Test
    void aSignInMadeWithAnAppTheServerNoLongerHasMustBeRenewed() {
        for (String type : new String[] {"TRAKT", "SIMKL"}) {
            var tracker = new Connection(UUID.randomUUID(), type, null, null, "TWO_WAY", null, "OK", null, null);
            assertThatThrownBy(() -> trackers.sync(UUID.randomUUID(), tracker, json.valueToTree(Map.of("token", "t"))))
                    .isInstanceOf(HttpClientErrorException.Unauthorized.class);
        }
    }
}
