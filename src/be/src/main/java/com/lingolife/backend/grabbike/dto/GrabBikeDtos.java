package com.lingolife.backend.grabbike.dto;

import com.lingolife.backend.grabbike.enums.GrabBikeRideState;
import java.time.Instant;

public final class GrabBikeDtos {
  private GrabBikeDtos() {}

  public record BookRideRequest(
      String vehicleId,
      String driverId,
      String passengerId,
      String destinationId,
      String destinationName,
      int distanceMeters) {}

  public record TransitionRideRequest(GrabBikeRideState nextState, Boolean helmetOn) {}

  public record GrabBikeRideResponse(
      Long id,
      String vehicleId,
      String driverId,
      String passengerId,
      String destinationId,
      String destinationName,
      int distanceMeters,
      int fareVnd,
      boolean helmetOn,
      GrabBikeRideState rideState,
      Instant createdAt) {}

  /** Lightweight dynamic state transmitted over multiplayer AOI sync (zero geometry/textures). */
  public record GrabBikeSyncDto(
      String vehicleId,
      double x,
      double z,
      double yaw,
      double speed,
      String driverId,
      String passengerId,
      GrabBikeRideState rideState) {}
}
