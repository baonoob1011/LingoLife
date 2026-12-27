package com.lingolife.backend.provisioning.dto.response;

import com.lingolife.backend.checkpoint.dto.response.PlayerCheckpointResponse;
import com.lingolife.backend.player.dto.response.PlayerSettingsResponse;
import com.lingolife.backend.profile.dto.response.PlayerProfileResponse;
import java.util.List;

public record PlayerBootstrapResponse(
    Long userId,
    String email,
    String displayName,
    List<String> roles,
    List<String> permissions,
    PlayerProfileResponse profile,
    PlayerSettingsResponse settings,
    PlayerCheckpointResponse checkpoint) {}
