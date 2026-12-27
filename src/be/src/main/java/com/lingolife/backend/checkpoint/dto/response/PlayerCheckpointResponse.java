package com.lingolife.backend.checkpoint.dto.response;

import java.time.Instant;

public record PlayerCheckpointResponse(
    Long id,
    Long playerId,
    Long sceneId,
    String sceneCode,
    double positionX,
    double positionY,
    double positionZ,
    double rotationY,
    Instant updatedAt,
    Long version) {}
