package com.lingolife.backend.world.dto.response;

import com.lingolife.backend.world.enums.SpawnType;

public record SpawnPointResponse(
    Long id,
    Long sceneId,
    Long worldId,
    String sceneCode,
    String code,
    SpawnType spawnType,
    double posX,
    double posY,
    double posZ,
    double rotY) {}
