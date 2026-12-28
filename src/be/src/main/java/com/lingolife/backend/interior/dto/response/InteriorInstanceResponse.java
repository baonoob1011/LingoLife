package com.lingolife.backend.interior.dto.response;

import java.util.Map;

public record InteriorInstanceResponse(
    Long id,
    String code,
    String name,
    String coordinateSpace,
    String status,
    Long definitionId,
    Long zoneId,
    Long parentId,
    double posX,
    double posY,
    double posZ,
    double rotX,
    double rotY,
    double rotZ,
    double scaleX,
    double scaleY,
    double scaleZ,
    Long version,
    Map<String, Object> propertyOverrides) {}
