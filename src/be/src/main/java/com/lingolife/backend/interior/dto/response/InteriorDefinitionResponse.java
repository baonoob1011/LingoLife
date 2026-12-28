package com.lingolife.backend.interior.dto.response;

import java.util.Map;

public record InteriorDefinitionResponse(
    Long id,
    String code,
    String name,
    Long assetId,
    String assetUri,
    String assetType,
    String assetStatus,
    Map<String, Object> defaultProperties) {}
