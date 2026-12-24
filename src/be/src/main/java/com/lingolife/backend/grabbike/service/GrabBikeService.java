package com.lingolife.backend.grabbike.service;

import com.lingolife.backend.grabbike.config.GrabBikeProperties;
import com.lingolife.backend.grabbike.dto.GrabBikeDtos.BookRideRequest;
import com.lingolife.backend.grabbike.dto.GrabBikeDtos.GrabBikeRideResponse;
import com.lingolife.backend.grabbike.dto.GrabBikeDtos.GrabBikeSyncDto;
import com.lingolife.backend.grabbike.dto.GrabBikeDtos.TransitionRideRequest;
import com.lingolife.backend.grabbike.entity.GrabBikeBookingEntity;
import com.lingolife.backend.grabbike.enums.GrabBikeRideState;
import com.lingolife.backend.grabbike.exception.GrabBikeException;
import com.lingolife.backend.grabbike.mapper.GrabBikeMapper;
import com.lingolife.backend.grabbike.repository.GrabBikeBookingRepository;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class GrabBikeService {

  private static final Set<GrabBikeRideState> ACTIVE_STATES =
      EnumSet.of(
          GrabBikeRideState.PICKUP_REQUESTED,
          GrabBikeRideState.ARRIVING,
          GrabBikeRideState.WAITING_FOR_PASSENGER,
          GrabBikeRideState.PASSENGER_BOARDING,
          GrabBikeRideState.IN_TRANSIT,
          GrabBikeRideState.ARRIVED);

  private final GrabBikeBookingRepository repository;
  private final GrabBikeMapper mapper;
  private final GrabBikeProperties properties;

  /** In-memory dynamic vehicle snapshots for 20-player AOI sync (never persisted per frame). */
  private final Map<String, GrabBikeSyncDto> liveSnapshots = new ConcurrentHashMap<>();

  public int calculateFareVnd(int distanceMeters) {
    int safeDist = Math.max(0, distanceMeters);
    int raw =
        Math.max(
            properties.getMinFareVnd(),
            properties.getBaseFareVnd() + safeDist * properties.getPerMeterVnd());
    int step = Math.max(1, properties.getRoundStepVnd());
    return Math.round((float) raw / step) * step;
  }

  @Transactional
  public GrabBikeRideResponse bookRide(BookRideRequest req) {
    if (req.passengerId() == null || req.passengerId().isBlank()) {
      throw new GrabBikeException(HttpStatus.BAD_REQUEST, "Passenger ID is required");
    }
    if (repository.existsByPassengerIdAndRideStateIn(req.passengerId(), ACTIVE_STATES)) {
      throw new GrabBikeException(HttpStatus.CONFLICT, "Passenger already has an active booking");
    }
    if (repository.existsByVehicleIdAndRideStateIn(req.vehicleId(), ACTIVE_STATES)) {
      throw new GrabBikeException(
          HttpStatus.CONFLICT, "GrabBike passenger seat is already occupied");
    }
    int fare = calculateFareVnd(req.distanceMeters());
    GrabBikeBookingEntity entity =
        new GrabBikeBookingEntity(
            req.vehicleId(),
            req.driverId(),
            req.passengerId(),
            req.destinationId(),
            req.destinationName(),
            Math.max(1, req.distanceMeters()),
            fare);
    return mapper.toResponse(repository.save(entity));
  }

  @Transactional
  public GrabBikeRideResponse transitionRide(Long rideId, TransitionRideRequest req) {
    GrabBikeBookingEntity entity =
        repository
            .findById(rideId)
            .orElseThrow(
                () -> new GrabBikeException(HttpStatus.NOT_FOUND, "GrabBike booking not found"));
    if (req.helmetOn() != null) {
      entity.setHelmetOn(req.helmetOn());
    }
    if (req.nextState() != null) {
      if (!entity.getRideState().canTransitionTo(req.nextState())) {
        throw new GrabBikeException(
            HttpStatus.BAD_REQUEST,
            "Invalid state transition: " + entity.getRideState() + " -> " + req.nextState());
      }
      entity.setRideState(req.nextState());
    }
    return mapper.toResponse(repository.save(entity));
  }

  @Transactional(readOnly = true)
  public List<GrabBikeRideResponse> listHistory(String passengerId) {
    return repository.findByPassengerIdOrderByCreatedAtDesc(passengerId).stream()
        .map(mapper::toResponse)
        .toList();
  }

  public void updateLiveSnapshot(GrabBikeSyncDto snapshot) {
    liveSnapshots.put(snapshot.vehicleId(), snapshot);
  }

  public List<GrabBikeSyncDto> getAoiSnapshots(double viewerX, double viewerZ) {
    double maxDistSq = properties.getAoiRadius() * properties.getAoiRadius();
    return liveSnapshots.values().stream()
        .filter(
            s -> {
              double dx = s.x() - viewerX;
              double dz = s.z() - viewerZ;
              return dx * dx + dz * dz <= maxDistSq;
            })
        .toList();
  }
}
