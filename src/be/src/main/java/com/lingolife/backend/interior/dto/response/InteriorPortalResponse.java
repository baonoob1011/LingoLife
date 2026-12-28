package com.lingolife.backend.interior.dto.response;

public record InteriorPortalResponse(
    Long id,
    String code,
    double triggerX,
    double triggerY,
    double triggerZ,
    double triggerRadius,
    Long targetSceneId) {}
