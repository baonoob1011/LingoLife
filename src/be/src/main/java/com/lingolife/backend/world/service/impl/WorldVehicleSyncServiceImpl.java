package com.lingolife.backend.world.service.impl;

import com.lingolife.backend.world.domain.VehicleMotion;
import com.lingolife.backend.world.entity.WorldVehicle;
import com.lingolife.backend.world.repository.WorldVehicleRepository;
import com.lingolife.backend.world.service.WorldVehicleSyncService;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class WorldVehicleSyncServiceImpl implements WorldVehicleSyncService {

  private static final Logger LOG = LoggerFactory.getLogger(WorldVehicleSyncServiceImpl.class);

  private final WorldVehicleRepository worldVehicleRepository;

  private final Map<String, Map<Integer, VehicleMotion>> statesByWorld = new ConcurrentHashMap<>();

  private final Map<String, AtomicBoolean> dirtyByWorld = new ConcurrentHashMap<>();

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
          List<WorldVehicle> entities =
              worldVehicleRepository.findByWorldCodeAndActiveTrueOrderBySortOrderAsc(code);
          for (WorldVehicle entity : entities) {
            double x = entity.getCurrentX() != null ? entity.getCurrentX() : entity.getSpawnX();
            double z = entity.getCurrentZ() != null ? entity.getCurrentZ() : entity.getSpawnZ();
            double yaw =
                entity.getCurrentYaw() != null ? entity.getCurrentYaw() : entity.getSpawnYaw();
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
          return map;
        });
  }

  private static double round3(double value) {
    return Math.round(value * 1000.0) / 1000.0;
  }
}
