package com.lingolife.backend.world.service;

import com.lingolife.backend.world.dto.response.WorldTimeResponse;

public interface WorldTimeService {

  WorldTimeResponse getWorldTime(Long worldId);

  WorldTimeResponse setWorldPhase(Long worldId, double phase);
}
