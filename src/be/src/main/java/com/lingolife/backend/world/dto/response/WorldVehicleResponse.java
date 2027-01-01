package com.lingolife.backend.world.dto.response;

public record WorldVehicleResponse(
    Long id,
    String vehicleCode,
    String kind,
    boolean playerTaxi,
    double spawnX,
    double spawnZ,
    double spawnYaw,
    int sortOrder,
    int scheduledPassengerCount,
    boolean active) {}
