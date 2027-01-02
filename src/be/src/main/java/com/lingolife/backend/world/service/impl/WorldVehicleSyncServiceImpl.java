package com.lingolife.backend.world.service.impl;

import com.lingolife.backend.world.domain.VehicleMotion;
import com.lingolife.backend.world.entity.WorldVehicle;
import com.lingolife.backend.world.repository.WorldVehicleRepository;
import com.lingolife.backend.world.service.WorldVehicleSyncService;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class WorldVehicleSyncServiceImpl implements WorldVehicleSyncService {

  private static final Logger LOG = LoggerFactory.getLogger(WorldVehicleSyncServiceImpl.class);

  private static final double STALLED_SPEED_THRESHOLD = 0.15;

  private static final double CLUSTER_DISTANCE_METERS = 6.5;

  private static final double MIN_SAFE_SPAWN_CLEARANCE_METERS = 3.5;

  private final WorldVehicleRepository worldVehicleRepository;

  private final Map<String, Map<Integer, VehicleMotion>> statesByWorld = new ConcurrentHashMap<>();

  private final Map<String, Map<Integer, SpawnPose>> spawnsByWorld = new ConcurrentHashMap<>();

  private final Map<String, Map<Integer, Long>> stalledSinceByWorld = new ConcurrentHashMap<>();

  private final Map<String, AtomicBoolean> dirtyByWorld = new ConcurrentHashMap<>();

  @Value("${multiplayer.vehicle-deadlock-timeout-ms:12000}")
  private long deadlockTimeoutMs = 12000L;

  private Clock clock = Clock.systemUTC();

  private record SpawnPose(double x, double z, double yaw) {}

  void setClock(Clock clock) {
    this.clock = clock;
  }

  void setDeadlockTimeoutMs(long deadlockTimeoutMs) {
    this.deadlockTimeoutMs = deadlockTimeoutMs;
  }

  @Override
  @Transactional(readOnly = true)
  public List<VehicleMotion> snapshot(String worldCode) {
    Map<Integer, VehicleMotion> worldMap = ensureLoaded(worldCode);
    if (worldMap.isEmpty()) {
      return List.of();
    }
    List<VehicleMotion> list = new ArrayList<>(worldMap.values());
    list.sort(Comparator.comparingInt(VehicleMotion::index));
    return list;
  }

  @Override
  public void updateStates(String worldCode, List<VehicleMotion> updates) {
    if (updates == null || updates.isEmpty()) {
      return;
    }
    Map<Integer, VehicleMotion> worldMap = ensureLoaded(worldCode);
    boolean changed = false;
    for (VehicleMotion incoming : updates) {
      if (!Double.isFinite(incoming.x())
          || !Double.isFinite(incoming.z())
          || !Double.isFinite(incoming.yaw())) {
        continue;
      }
      if (incoming.x() < -140 || incoming.x() > 160 || incoming.z() < -140 || incoming.z() > 140) {
        continue;
      }
      VehicleMotion existing = worldMap.get(incoming.index());
      if (existing == null) {
        continue;
      }
      worldMap.put(
          incoming.index(),
          new VehicleMotion(
              existing.index(),
              existing.code(),
              existing.kind(),
              round3(incoming.x()),
              round3(incoming.z()),
              round3(incoming.yaw()),
              round3(incoming.speed()),
              incoming.brake(),
              round3(incoming.turn()),
              incoming.station(),
              round3(Math.max(0.0, Math.min(1.0, incoming.doorOpen())))));
      changed = true;
    }
    if (resolveServerDeadlocks(worldCode, worldMap)) {
      changed = true;
    }
    if (changed) {
      dirtyByWorld.computeIfAbsent(worldCode, key -> new AtomicBoolean(false)).set(true);
    }
  }

  @Override
  @Transactional
  public void flushDirtyToDb() {
    for (Map.Entry<String, AtomicBoolean> entry : dirtyByWorld.entrySet()) {
      if (!entry.getValue().compareAndSet(true, false)) {
        continue;
      }
      String worldCode = entry.getKey();
      Map<Integer, VehicleMotion> worldMap = statesByWorld.get(worldCode);
      if (worldMap == null || worldMap.isEmpty()) {
        continue;
      }
      try {
        List<WorldVehicle> entities =
            worldVehicleRepository.findByWorldCodeAndActiveTrueOrderBySortOrderAsc(worldCode);
        boolean anySaved = false;
        for (WorldVehicle entity : entities) {
          VehicleMotion motion = worldMap.get(entity.getSortOrder());
          if (motion == null) {
            continue;
          }
          entity.setCurrentX(motion.x());
          entity.setCurrentZ(motion.z());
          entity.setCurrentYaw(motion.yaw());
          anySaved = true;
        }
        if (anySaved) {
          worldVehicleRepository.saveAll(entities);
        }
      } catch (Exception ex) {
        entry.getValue().set(true);
        LOG.warn("Failed to flush vehicle positions for {}: {}", worldCode, ex.getMessage());
      }
    }
  }

  private Map<Integer, VehicleMotion> ensureLoaded(String worldCode) {
    return statesByWorld.computeIfAbsent(
        worldCode,
        code -> {
          Map<Integer, VehicleMotion> map = new ConcurrentHashMap<>();
          Map<Integer, SpawnPose> spawnMap = new ConcurrentHashMap<>();
          List<WorldVehicle> entities =
              worldVehicleRepository.findByWorldCodeAndActiveTrueOrderBySortOrderAsc(code);
          for (WorldVehicle entity : entities) {
            spawnMap.put(
                entity.getSortOrder(),
                new SpawnPose(entity.getSpawnX(), entity.getSpawnZ(), entity.getSpawnYaw()));
            double x = entity.getCurrentX() != null ? entity.getCurrentX() : entity.getSpawnX();
            double z = entity.getCurrentZ() != null ? entity.getCurrentZ() : entity.getSpawnZ();
            double yaw =
                entity.getCurrentYaw() != null ? entity.getCurrentYaw() : entity.getSpawnYaw();
            if (isOverlappingAny(x, z, map, -1)) {
              x = entity.getSpawnX();
              z = entity.getSpawnZ();
              yaw = entity.getSpawnYaw();
            }
            map.put(
                entity.getSortOrder(),
                new VehicleMotion(
                    entity.getSortOrder(),
                    entity.getVehicleCode(),
                    entity.getKind(),
                    x,
                    z,
                    yaw,
                    0.0,
                    false,
                    0.0,
                    false,
                    0.0));
          }
          spawnsByWorld.put(code, spawnMap);
          return map;
        });
  }

  private boolean resolveServerDeadlocks(String worldCode, Map<Integer, VehicleMotion> worldMap) {
    if (worldMap.size() < 2 || deadlockTimeoutMs <= 0) {
      return false;
    }
    long nowMs = clock.millis();
    Map<Integer, Long> stalledMap =
        stalledSinceByWorld.computeIfAbsent(worldCode, key -> new ConcurrentHashMap<>());
    Map<Integer, SpawnPose> spawnMap = spawnsByWorld.getOrDefault(worldCode, Map.of());
    List<VehicleMotion> all = new ArrayList<>(worldMap.values());
    all.sort(Comparator.comparingInt(VehicleMotion::index));

    VehicleMotion candidateToReset = null;
    long longestStallMs = deadlockTimeoutMs - 1;

    for (VehicleMotion vehicle : all) {
      boolean mutuallyStalled =
          !vehicle.station()
              && Math.abs(vehicle.speed()) < STALLED_SPEED_THRESHOLD
              && hasNearbyStoppedVehicle(vehicle, all);
      if (!mutuallyStalled) {
        stalledMap.remove(vehicle.index());
        continue;
      }
      long since = stalledMap.computeIfAbsent(vehicle.index(), key -> nowMs);
      long stalledDuration = nowMs - since;
      if (stalledDuration >= deadlockTimeoutMs) {
        // Prefer resetting non-bus traffic cars first to keep public bus transit smooth.
        long score = stalledDuration + ("bus".equalsIgnoreCase(vehicle.kind()) ? -2000L : 0L);
        if (score > longestStallMs) {
          longestStallMs = score;
          candidateToReset = vehicle;
        }
      }
    }

    if (candidateToReset == null) {
      return false;
    }
    SpawnPose spawn = spawnMap.get(candidateToReset.index());
    if (spawn == null
        || isOverlappingAny(spawn.x(), spawn.z(), worldMap, candidateToReset.index())) {
      return false;
    }
    worldMap.put(
        candidateToReset.index(),
        new VehicleMotion(
            candidateToReset.index(),
            candidateToReset.code(),
            candidateToReset.kind(),
            round3(spawn.x()),
            round3(spawn.z()),
            round3(spawn.yaw()),
            0.0,
            false,
            0.0,
            false,
            0.0));
    stalledMap.remove(candidateToReset.index());
    LOG.info(
        "Server traffic watchdog cleared deadlocked vehicle {} in world {}",
        candidateToReset.code(),
        worldCode);
    return true;
  }

  private boolean hasNearbyStoppedVehicle(VehicleMotion subject, List<VehicleMotion> all) {
    for (VehicleMotion other : all) {
      if (other.index() == subject.index()) {
        continue;
      }
      if (Math.abs(other.speed()) >= STALLED_SPEED_THRESHOLD) {
        continue;
      }
      if (Math.hypot(subject.x() - other.x(), subject.z() - other.z()) <= CLUSTER_DISTANCE_METERS) {
        return true;
      }
    }
    return false;
  }

  private boolean isOverlappingAny(
      double x, double z, Map<Integer, VehicleMotion> worldMap, int ignoreIndex) {
    for (VehicleMotion other : worldMap.values()) {
      if (other.index() == ignoreIndex) {
        continue;
      }
      if (Math.hypot(x - other.x(), z - other.z()) < MIN_SAFE_SPAWN_CLEARANCE_METERS) {
        return true;
      }
    }
    return false;
  }

  private static double round3(double value) {
    return Math.round(value * 1000.0) / 1000.0;
  }
}
