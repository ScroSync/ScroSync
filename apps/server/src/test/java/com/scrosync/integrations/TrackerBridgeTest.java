package com.scrosync.integrations;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.scrosync.ApiException;
import com.scrosync.integrations.ConnectionService.Connection;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.HttpClientErrorException;
import tools.jackson.databind.json.JsonMapper;

/** A server without its own tracker apps, like the hosted one for SIMKL. */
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
    void aSimklSignInMadeWithAnAppTheServerNoLongerHasMustBeRenewed() {
        var simkl = new Connection(UUID.randomUUID(), "SIMKL", null, null, "TWO_WAY", null, "OK", null, null);
        assertThatThrownBy(() -> trackers.sync(UUID.randomUUID(), simkl, json.valueToTree(Map.of("token", "t"))))
                .isInstanceOf(HttpClientErrorException.Unauthorized.class);
    }
}
