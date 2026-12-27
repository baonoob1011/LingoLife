package com.lingolife.backend.profile.service;

import com.lingolife.backend.profile.dto.request.UpdatePlayerProfileRequest;
import com.lingolife.backend.profile.dto.response.PlayerProfileResponse;

public interface PlayerProfileService {

  PlayerProfileResponse getOwnProfile();

  PlayerProfileResponse updateOwnProfile(UpdatePlayerProfileRequest request);
}
