package com.lingolife.backend.world.dto.response;

public record WorldTimeResponse(
    Long worldId, long dayCycleEpochMs, int dayCycleDurationSeconds, long serverTimeMs) {}
