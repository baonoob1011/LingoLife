package com.lingolife.backend.grabbike.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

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
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class GrabBikeServiceTest {

  private GrabBikeBookingRepository repository;
  private GrabBikeService service;

  @BeforeEach
  void setUp() {
    repository = mock(GrabBikeBookingRepository.class);
    GrabBikeMapper mapper =
        entity ->
            new GrabBikeRideResponse(
                entity.getId(),
                entity.getVehicleId(),
                entity.getDriverId(),
                entity.getPassengerId(),
                entity.getDestinationId(),
                entity.getDestinationName(),
                entity.getDistanceMeters(),
                entity.getFareVnd(),
                entity.isHelmetOn(),
                entity.getRideState(),
                entity.getCreatedAt());
    GrabBikeProperties props = new GrabBikeProperties();
    service = new GrabBikeService(repository, mapper, props);
  }

  @Test
  void preventsDuplicateBookingAndSeatOccupation() {
    BookRideRequest req =
        new BookRideRequest("grabbike-01", "gb-driver-1", "player-1", "cafe", "Starbucks", 30);
    when(repository.existsByPassengerIdAndRideStateIn(any(), any())).thenReturn(true);
    GrabBikeException ex = assertThrows(GrabBikeException.class, () -> service.bookRide(req));
    assertEquals(HttpStatus.CONFLICT, ex.getStatus());

    when(repository.existsByPassengerIdAndRideStateIn(any(), any())).thenReturn(false);
    when(repository.existsByVehicleIdAndRideStateIn(any(), any())).thenReturn(true);
    GrabBikeException ex2 = assertThrows(GrabBikeException.class, () -> service.bookRide(req));
    assertEquals(HttpStatus.CONFLICT, ex2.getStatus());
  }

  @Test
  void validatesRideStateTransitionsAndFareCalculation() {
    assertEquals(26000, service.calculateFareVnd(30));

    GrabBikeBookingEntity entity =
        new GrabBikeBookingEntity(
            "grabbike-01", "gb-driver-1", "player-1", "cafe", "Starbucks", 30, 26000);
    when(repository.findById(1L)).thenReturn(Optional.of(entity));
    when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));

    GrabBikeRideResponse waiting =
        service.transitionRide(
            1L, new TransitionRideRequest(GrabBikeRideState.WAITING_FOR_PASSENGER, true));
    assertEquals(GrabBikeRideState.WAITING_FOR_PASSENGER, waiting.rideState());
    assertTrue(waiting.helmetOn());

    assertThrows(
        GrabBikeException.class,
        () ->
            service.transitionRide(
                1L, new TransitionRideRequest(GrabBikeRideState.COMPLETED, null)));
  }

  @Test
  void filtersMultiplayerSnapshotsByAoiRadius() {
    service.updateLiveSnapshot(
        new GrabBikeSyncDto(
            "grabbike-01", 2.0, -3.0, 0.0, 4.5, "gb-driver-1", null, GrabBikeRideState.AVAILABLE));
    service.updateLiveSnapshot(
        new GrabBikeSyncDto(
            "grabbike-02",
            120.0,
            -90.0,
            0.0,
            4.5,
            "gb-driver-2",
            null,
            GrabBikeRideState.AVAILABLE));

    List<GrabBikeSyncDto> near = service.getAoiSnapshots(0.0, 0.0);
    assertEquals(1, near.size());
    assertEquals("grabbike-01", near.getFirst().vehicleId());
  }
}
