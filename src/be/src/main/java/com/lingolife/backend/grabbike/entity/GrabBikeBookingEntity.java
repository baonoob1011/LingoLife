package com.lingolife.backend.grabbike.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.grabbike.enums.GrabBikeRideState;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Persists business-level GrabBike ride bookings, fares, and completed ride history. Per-frame
 * coordinates are kept in memory for AOI synchronization and never persisted to PostgreSQL.
 */
@Entity
@Table(
    name = "grabbike_bookings",
    indexes = {
      @Index(name = "idx_grabbike_passenger_state", columnList = "passenger_id, ride_state"),
      @Index(name = "idx_grabbike_vehicle_state", columnList = "vehicle_id, ride_state")
    })
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class GrabBikeBookingEntity extends BaseEntity {

  @Column(name = "vehicle_id", nullable = false, length = 64)
  private String vehicleId;

  @Column(name = "driver_id", nullable = false, length = 64)
  private String driverId;

  @Column(name = "passenger_id", nullable = false, length = 128)
  private String passengerId;

  @Column(name = "destination_id", nullable = false, length = 64)
  private String destinationId;

  @Column(name = "destination_name", nullable = false, length = 128)
  private String destinationName;

  @Column(name = "distance_meters", nullable = false)
  private int distanceMeters;

  @Column(name = "fare_vnd", nullable = false)
  private int fareVnd;

  @Column(name = "helmet_on", nullable = false)
  private boolean helmetOn;

  @Enumerated(EnumType.STRING)
  @Column(name = "ride_state", nullable = false, length = 32)
  private GrabBikeRideState rideState;

  public GrabBikeBookingEntity(
      String vehicleId,
      String driverId,
      String passengerId,
      String destinationId,
      String destinationName,
      int distanceMeters,
      int fareVnd) {
    this.vehicleId = vehicleId;
    this.driverId = driverId;
    this.passengerId = passengerId;
    this.destinationId = destinationId;
    this.destinationName = destinationName;
    this.distanceMeters = distanceMeters;
    this.fareVnd = fareVnd;
    this.helmetOn = false;
    this.rideState = GrabBikeRideState.PICKUP_REQUESTED;
  }
}
