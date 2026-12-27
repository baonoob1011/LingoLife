package com.lingolife.backend.player.service;

import com.lingolife.backend.player.dto.request.UpdatePlayerSettingsRequest;
import com.lingolife.backend.player.dto.response.PlayerSettingsResponse;

public interface PlayerSettingsService {

  PlayerSettingsResponse getOwnSettings();

  PlayerSettingsResponse updateOwnSettings(UpdatePlayerSettingsRequest request);
}
