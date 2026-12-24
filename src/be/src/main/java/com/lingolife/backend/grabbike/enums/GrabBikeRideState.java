package com.lingolife.backend.grabbike.enums;

import java.util.EnumSet;
import java.util.Set;

/** Authoritative GrabBike ride lifecycle state machine. */
public enum GrabBikeRideState {
  AVAILABLE,
  PICKUP_REQUESTED,
  ARRIVING,
  WAITING_FOR_PASSENGER,
  PASSENGER_BOARDING,
  IN_TRANSIT,
  ARRIVED,
  COMPLETED,
  CANCELLED;

  public boolean canTransitionTo(GrabBikeRideState next) {
    if (this == next) {
      return true;
    }
    return allowedNext().contains(next);
  }

  private Set<GrabBikeRideState> allowedNext() {
    return switch (this) {
      case AVAILABLE -> EnumSet.of(PICKUP_REQUESTED, WAITING_FOR_PASSENGER);
      case PICKUP_REQUESTED -> EnumSet.of(ARRIVING, WAITING_FOR_PASSENGER, CANCELLED);
      case ARRIVING -> EnumSet.of(WAITING_FOR_PASSENGER, CANCELLED);
      case WAITING_FOR_PASSENGER -> EnumSet.of(PASSENGER_BOARDING, CANCELLED);
      case PASSENGER_BOARDING -> EnumSet.of(IN_TRANSIT, CANCELLED);
      case IN_TRANSIT -> EnumSet.of(ARRIVED, CANCELLED);
      case ARRIVED -> EnumSet.of(COMPLETED, IN_TRANSIT);
      case COMPLETED, CANCELLED -> EnumSet.of(AVAILABLE);
    };
  }
}
