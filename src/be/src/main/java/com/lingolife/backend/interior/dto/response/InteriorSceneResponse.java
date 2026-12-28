package com.lingolife.backend.interior.dto.response;

public record InteriorSceneResponse(
    Long id,
    String code,
    String name,
    Long worldId,
    Long buildingId,
    Long floorId,
    String shellAssetUri,
    String shellAssetType,
    String shellAssetStatus) {}
