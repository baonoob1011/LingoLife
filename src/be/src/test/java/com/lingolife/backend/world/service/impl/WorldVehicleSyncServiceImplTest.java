package com.lingolife.backend.world.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

import com.lingolife.backend.world.domain.VehicleMotion;
import com.lingolife.backend.world.entity.WorldVehicle;
import com.lingolife.backend.world.repository.WorldVehicleRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class WorldVehicleSyncServiceImplTest {

  @Mock private WorldVehicleRepository worldVehicleRepository;

  private WorldVehicleSyncServiceImpl service;

  @BeforeEach
  void setUp() {
    service = new WorldVehicleSyncServiceImpl(worldVehicleRepository);
    service.setDeadlockTimeoutMs(5000L);
  }

  @Test
  void clearsMutuallyStalledVehicleClusterToCleanSpawnAfterTimeout() {
    WorldVehicle taxi =
        WorldVehicle.builder()
            .vehicleCode("TAXI_01")
            .kind("taxi")
            .sortOrder(0)
            .spawnX(-12.0)
            .spawnZ(0.0)
            .spawnYaw(0.0)
            .currentX(10.0)
            .currentZ(0.0)
            .currentYaw(0.0)
            .active(true)
            .build();
    WorldVehicle bus =
        WorldVehicle.builder()
            .vehicleCode("BUS_01")
            .kind("bus")
            .sortOrder(1)
            .spawnX(40.0)
            .spawnZ(-36.0)
            .spawnYaw(0.0)
            .currentX(14.0)
            .currentZ(0.0)
            .currentYaw(Math.PI)
            .active(true)
            .build();
    when(worldVehicleRepository.findByWorldCodeAndActiveTrueOrderBySortOrderAsc("maple-city"))
        .thenReturn(List.of(taxi, bus));

    List<VehicleMotion> jammed =
        List.of(
            new VehicleMotion(0, "TAXI_01", "taxi", 10.0, 0.0, 0.0, 0.0, true, 0.0, false, 0.0),
            new VehicleMotion(1, "BUS_01", "bus", 14.0, 0.0, Math.PI, 0.0, true, 0.0, false, 0.0));

    service.setClock(Clock.fixed(Instant.parse("2027-01-02T10:00:00Z"), ZoneOffset.UTC));
    service.updateStates("maple-city", jammed);

    // Still within timeout: neither vehicle reset yet.
    assertEquals(10.0, service.snapshot("maple-city").get(0).x());
    assertEquals(14.0, service.snapshot("maple-city").get(1).x());

    // After 6s mutual stall: watchdog resets taxi (preserving bus) back to clean spawn.
    service.setClock(Clock.fixed(Instant.parse("2027-01-02T10:00:06Z"), ZoneOffset.UTC));
    service.updateStates("maple-city", jammed);

    List<VehicleMotion> resolved = service.snapshot("maple-city");
    assertEquals(-12.0, resolved.get(0).x());
    assertEquals(14.0, resolved.get(1).x());
  }

  @Test
  void separatesOverlappingSavedPositionsOnInitialLoad() {
    WorldVehicle first =
        WorldVehicle.builder()
            .vehicleCode("TAXI_01")
            .kind("taxi")
            .sortOrder(0)
            .spawnX(-12.0)
            .spawnZ(0.0)
            .spawnYaw(0.0)
            .currentX(5.0)
            .currentZ(5.0)
            .currentYaw(0.0)
            .active(true)
            .build();
    WorldVehicle second =
        WorldVehicle.builder()
            .vehicleCode("CAR_02")
            .kind("vf3")
            .sortOrder(1)
            .spawnX(28.0)
            .spawnZ(-20.0)
            .spawnYaw(0.0)
            .currentX(5.5)
            .currentZ(5.2)
            .currentYaw(0.0)
            .active(true)
            .build();
    when(worldVehicleRepository.findByWorldCodeAndActiveTrueOrderBySortOrderAsc("maple-city"))
        .thenReturn(List.of(first, second));

    List<VehicleMotion> loaded = service.snapshot("maple-city");
    assertEquals(5.0, loaded.get(0).x());
    assertEquals(28.0, loaded.get(1).x());
    assertEquals(-20.0, loaded.get(1).z());
  }
}
