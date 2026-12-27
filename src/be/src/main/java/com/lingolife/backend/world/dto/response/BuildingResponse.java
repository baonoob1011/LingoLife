package com.lingolife.backend.world.dto.response;

import java.util.List;

public record BuildingResponse(
    String code,
    String displayName,
    String buildingTypeCode,
    Long worldId,
    String worldCode,
    String zoneCode,
    double posX,
    double posY,
    double posZ,
    double rotX,
    double rotY,
    double rotZ,
    double scaleX,
    double scaleY,
    double scaleZ,
    double width,
    double depth,
    Double height,
    int facingSide,
    double footprintRearZ,
    Long exteriorAssetId,
    List<BuildingEntranceResponse> entrances) {}
