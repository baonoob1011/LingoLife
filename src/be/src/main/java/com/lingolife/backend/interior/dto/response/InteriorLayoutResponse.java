package com.lingolife.backend.interior.dto.response;

import java.util.List;

public record InteriorLayoutResponse(
    InteriorSceneResponse scene,
    List<InteriorFloorResponse> floors,
    List<InteriorZoneResponse> zones,
    List<InteriorDefinitionResponse> definitions,
    List<InteriorInstanceResponse> instances,
    List<InteriorPortalResponse> portals) {}
