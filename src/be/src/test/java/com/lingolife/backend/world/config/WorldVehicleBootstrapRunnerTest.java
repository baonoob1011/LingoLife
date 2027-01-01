package com.lingolife.backend.world.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.world.entity.World;
import com.lingolife.backend.world.entity.WorldVehicle;
import com.lingolife.backend.world.repository.WorldRepository;
import com.lingolife.backend.world.repository.WorldVehicleRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class WorldVehicleBootstrapRunnerTest {

  @Mock private WorldRepository worldRepository;

  @Mock private WorldVehicleRepository worldVehicleRepository;

  private WorldVehicleBootstrapRunner runner;

  @BeforeEach
  void setUp() {
    runner = new WorldVehicleBootstrapRunner(worldRepository, worldVehicleRepository);
  }

  @Test
  void seedsOnlyTwoScheduledPassengersForTheBus() {
    World world = mock(World.class);
    when(world.getId()).thenReturn(1L);
    when(worldRepository.findByCode(WorldBootstrapRunner.DEFAULT_WORLD_CODE))
        .thenReturn(Optional.of(world));
    when(worldVehicleRepository.findByWorldIdAndVehicleCode(eq(1L), anyString()))
        .thenReturn(Optional.empty());
    when(worldVehicleRepository.findByWorldId(1L)).thenReturn(List.of());

    runner.run(null);

    ArgumentCaptor<WorldVehicle> vehicles = ArgumentCaptor.forClass(WorldVehicle.class);
    verify(worldVehicleRepository, times(5)).save(vehicles.capture());

    WorldVehicle bus =
        vehicles.getAllValues().stream()
            .filter(vehicle -> vehicle.getVehicleCode().equals("maple-bus-01"))
            .findFirst()
            .orElseThrow();

    assertThat(bus.getScheduledPassengerCount()).isEqualTo(2);
    assertThat(vehicles.getAllValues())
        .filteredOn(v -> !v.getKind().equals("bus"))
        .allSatisfy(vehicle -> assertThat(vehicle.getScheduledPassengerCount()).isZero());
  }

  @Test
  void updatesTheExistingBusPassengerCountFromTheSeed() {
    World world = mock(World.class);
    when(world.getId()).thenReturn(1L);
    when(worldRepository.findByCode(WorldBootstrapRunner.DEFAULT_WORLD_CODE))
        .thenReturn(Optional.of(world));
    WorldVehicle existingBus =
        WorldVehicle.builder()
            .world(world)
            .vehicleCode("maple-bus-01")
            .kind("bus")
            .scheduledPassengerCount(6)
            .build();
    when(worldVehicleRepository.findByWorldIdAndVehicleCode(eq(1L), anyString()))
        .thenAnswer(
            invocation ->
                "maple-bus-01".equals(invocation.getArgument(1))
                    ? Optional.of(existingBus)
                    : Optional.empty());
    when(worldVehicleRepository.findByWorldId(1L)).thenReturn(List.of(existingBus));

    runner.run(null);

    assertThat(existingBus.getScheduledPassengerCount()).isEqualTo(2);
    verify(worldVehicleRepository).save(existingBus);
  }
}
