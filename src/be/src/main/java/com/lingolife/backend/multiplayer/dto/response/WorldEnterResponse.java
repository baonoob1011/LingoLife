package com.lingolife.backend.multiplayer.dto.response;

public record WorldEnterResponse(
    String wsTicket,
    String wsPath,
    Long playerId,
    Long worldId,
    Long sceneId,
    String sceneCode,
    double positionX,
    double positionY,
    double positionZ,
    double rotationY,
    String characterName,
    String avatarCode,
    String avatarModelUrl,
    int simulationTps,
    int snapshotHz,
    long dayCycleEpochMs,
    int dayCycleDurationSeconds,
    long serverTimeMs) {}
