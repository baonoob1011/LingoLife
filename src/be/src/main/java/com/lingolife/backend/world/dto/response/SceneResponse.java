package com.lingolife.backend.world.dto.response;

import com.lingolife.backend.world.enums.SceneType;

public record SceneResponse(
    Long id,
    Long worldId,
    String code,
    String name,
    SceneType sceneType,
    boolean active,
    double minX,
    double minY,
    double minZ,
    double maxX,
    double maxY,
    double maxZ) {}
