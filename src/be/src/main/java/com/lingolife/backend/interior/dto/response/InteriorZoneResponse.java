package com.lingolife.backend.interior.dto.response;

public record InteriorZoneResponse(
    Long id,
    String code,
    String name,
    String zoneType,
    boolean restricted,
    double minX,
    double minY,
    double minZ,
    double maxX,
    double maxY,
    double maxZ) {}
