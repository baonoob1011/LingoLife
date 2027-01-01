package com.lingolife.backend.world.config;

import com.lingolife.backend.world.entity.World;
import com.lingolife.backend.world.entity.WorldVehicle;
import com.lingolife.backend.world.repository.WorldRepository;
import com.lingolife.backend.world.repository.WorldVehicleRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(4)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.bootstrap.enabled", havingValue = "true", matchIfMissing = true)
public class WorldVehicleBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG = LoggerFactory.getLogger(WorldVehicleBootstrapRunner.class);

  private static final String MAPLE_WORLD_CODE = WorldBootstrapRunner.DEFAULT_WORLD_CODE;

  private final WorldRepository worldRepository;

  private final WorldVehicleRepository worldVehicleRepository;

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    World mapleWorld = worldRepository.findByCode(MAPLE_WORLD_CODE).orElse(null);
    if (mapleWorld == null) {
      return;
    }

    List<VehicleSeed> seeds =
        List.of(
            new VehicleSeed("maple-taxi-01", "taxi", true, 6.5, -1.7, Math.PI, 0, 0),
            new VehicleSeed("maple-bus-01", "bus", false, 48.5, -34.03, Math.PI, 1, 2),
            new VehicleSeed("maple-sedan-01", "sedan", false, 37.8, 1.7, 0.0, 2, 0),
            new VehicleSeed("maple-suv-01", "suv", false, -9.8, 45.1, 0.0, 3, 0),
            new VehicleSeed("maple-hatchback-01", "hatchback", false, 91.4, -44.5, 0.0, 4, 0));

    int inserted = 0;
    for (VehicleSeed seed : seeds) {
      WorldVehicle existing =
          worldVehicleRepository
              .findByWorldIdAndVehicleCode(mapleWorld.getId(), seed.vehicleCode())
              .orElse(null);
      if (existing != null) {
        if (existing.getSortOrder() != seed.sortOrder()
            || existing.getScheduledPassengerCount() != seed.scheduledPassengerCount()
            || !existing.isActive()) {
          existing.setSortOrder(seed.sortOrder());
          existing.setScheduledPassengerCount(seed.scheduledPassengerCount());
          existing.setActive(true);
          worldVehicleRepository.save(existing);
        }
        continue;
      }
      worldVehicleRepository.save(
          WorldVehicle.builder()
              .world(mapleWorld)
              .vehicleCode(seed.vehicleCode())
              .kind(seed.kind())
              .playerTaxi(seed.playerTaxi())
              .spawnX(seed.spawnX())
              .spawnZ(seed.spawnZ())
              .spawnYaw(seed.spawnYaw())
              .currentX(seed.spawnX())
              .currentZ(seed.spawnZ())
              .currentYaw(seed.spawnYaw())
              .sortOrder(seed.sortOrder())
              .scheduledPassengerCount(seed.scheduledPassengerCount())
              .active(true)
              .build());
      inserted++;
    }

    for (WorldVehicle vehicle : worldVehicleRepository.findByWorldId(mapleWorld.getId())) {
      boolean inSeeds =
          seeds.stream().anyMatch(s -> s.vehicleCode().equals(vehicle.getVehicleCode()));
      if (!inSeeds && vehicle.isActive()) {
        vehicle.setActive(false);
        worldVehicleRepository.save(vehicle);
      }
    }

    if (inserted > 0) {
      LOG.info("Seeded {} world vehicles for {}", inserted, MAPLE_WORLD_CODE);
    }
  }

  private record VehicleSeed(
      String vehicleCode,
      String kind,
      boolean playerTaxi,
      double spawnX,
      double spawnZ,
      double spawnYaw,
      int sortOrder,
      int scheduledPassengerCount) {}
}
