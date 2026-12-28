package com.lingolife.backend.interior.dto.response;

public record InteriorFloorResponse(
    Long id, String code, String name, int floorNumber, double elevationY, double ceilingHeight) {}
