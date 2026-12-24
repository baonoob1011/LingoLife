package com.lingolife.backend.grabbike.repository;

import com.lingolife.backend.grabbike.entity.GrabBikeBookingEntity;
import com.lingolife.backend.grabbike.enums.GrabBikeRideState;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GrabBikeBookingRepository extends JpaRepository<GrabBikeBookingEntity, Long> {

  boolean existsByPassengerIdAndRideStateIn(
      String passengerId, Collection<GrabBikeRideState> activeStates);

  boolean existsByVehicleIdAndRideStateIn(
      String vehicleId, Collection<GrabBikeRideState> occupiedStates);

  List<GrabBikeBookingEntity> findByPassengerIdOrderByCreatedAtDesc(String passengerId);
}
