package com.lingolife.backend.world.dto.response;

public record BuildingEntranceResponse(
    String code,
    String name,
    boolean primary,
    double posX,
    double posY,
    double posZ,
    double facingYaw,
    double triggerRadius,
    Long targetSceneId,
    String targetSceneCode,
    String targetSpawnPointCode) {}
