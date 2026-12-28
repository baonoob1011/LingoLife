package com.lingolife.backend.world.service.impl;

import com.lingolife.backend.world.domain.BuildingCatalogSeed;
import com.lingolife.backend.world.domain.BuildingCatalogSeed.BuildingSeed;
import com.lingolife.backend.world.domain.BuildingCatalogSeed.EntranceSeed;
import com.lingolife.backend.world.domain.BuildingCatalogSeed.ZoneSeed;
import com.lingolife.backend.world.entity.Building;
import com.lingolife.backend.world.entity.BuildingEntrance;
import com.lingolife.backend.world.entity.BuildingType;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.entity.SpawnPoint;
import com.lingolife.backend.world.entity.World;
import com.lingolife.backend.world.entity.WorldZone;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.repository.BuildingEntranceRepository;
import com.lingolife.backend.world.repository.BuildingRepository;
import com.lingolife.backend.world.repository.BuildingTypeRepository;
import com.lingolife.backend.world.repository.WorldZoneRepository;
import com.lingolife.backend.world.service.BuildingImportService;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
public class BuildingImportServiceImpl implements BuildingImportService {
  private final JsonMapper objectMapper;

  private final WorldZoneRepository worldZoneRepository;

  private final BuildingTypeRepository buildingTypeRepository;

  private final BuildingRepository buildingRepository;

  private final BuildingEntranceRepository buildingEntranceRepository;

  @Override
  @Transactional
  public void importCatalog(World world) {
    BuildingCatalogSeed catalog = readCatalog();
    if (!catalog.worldCode().equals(world.getCode())
        || !"RIGHT_HANDED_Y_UP_METERS".equals(world.getCoordinateSystem())) {
      throw new IllegalStateException(
          "Building catalog world or coordinate system differs from database");
    }
    Map<String, WorldZone> zones = new HashMap<>();
    Set<String> seenZones = new HashSet<>();
    for (ZoneSeed seed : catalog.zones()) {
      if (!seenZones.add(seed.code()) || seed.width() <= 0 || seed.depth() <= 0) {
        throw new IllegalStateException("Invalid or duplicate zone: " + seed.code());
      }
      WorldZone zone =
          worldZoneRepository
              .findByCode(seed.code())
              .orElseGet(() -> WorldZone.builder().code(seed.code()).world(world).build());
      if (!zone.getWorld().getId().equals(world.getId())) {
        throw new IllegalStateException("Zone belongs to another world: " + seed.code());
      }
      zone.setName(seed.name());
      zone.setZoneType(seed.zoneType());
      zone.setStatus(WorldStatus.ACTIVE);
      zone.setChunkX(seed.chunkX());
      zone.setChunkZ(seed.chunkZ());
      zone.setCenterX(seed.centerX());
      zone.setCenterY(seed.centerY());
      zone.setCenterZ(seed.centerZ());
      zone.setWidth(seed.width());
      zone.setDepth(seed.depth());
      zones.put(seed.code(), worldZoneRepository.save(zone));
    }

    Set<String> seenBuildings = new HashSet<>();
    for (BuildingSeed seed : catalog.buildings()) {
      if (!seenBuildings.add(seed.code())
          || !zones.containsKey(seed.zoneCode())
          || seed.width() <= 0
          || seed.depth() <= 0
          || seed.facingSide() * seed.facingSide() != 1) {
        throw new IllegalStateException("Invalid or duplicate building: " + seed.code());
      }
      BuildingType type =
          buildingTypeRepository
              .findByCode(seed.buildingTypeCode())
              .orElseGet(() -> BuildingType.builder().code(seed.buildingTypeCode()).build());
      type.setName(seed.buildingTypeCode().replace('_', ' '));
      type = buildingTypeRepository.save(type);
      Building building =
          buildingRepository
              .findByCode(seed.code())
              .orElseGet(() -> Building.builder().code(seed.code()).world(world).build());
      if (!building.getWorld().getId().equals(world.getId())) {
        throw new IllegalStateException("Building belongs to another world: " + seed.code());
      }
      applyBuilding(seed, building, type, zones.get(seed.zoneCode()));
      building = buildingRepository.save(building);
      upsertEntrance(building, seed.entrance());
    }
  }

  @Override
  @Transactional
  public void linkInterior(String buildingCode, Scene scene, SpawnPoint spawnPoint) {
    Building building =
        buildingRepository
            .findByCode(buildingCode)
            .orElseThrow(() -> new IllegalStateException("Missing building: " + buildingCode));
    if (!scene.getWorld().getId().equals(building.getWorld().getId())) {
      throw new IllegalStateException(
          "Interior scene belongs to another world: " + scene.getCode());
    }
    scene.setBuildingId(building.getId());
    BuildingEntrance entrance =
        buildingEntranceRepository
            .findByBuildingIdAndCode(building.getId(), "main")
            .orElseThrow(() -> new IllegalStateException("Missing main entrance: " + buildingCode));
    entrance.setTargetScene(scene);
    entrance.setTargetSpawnPoint(spawnPoint);
    buildingEntranceRepository.save(entrance);
  }

  private BuildingCatalogSeed readCatalog() {
    try (InputStream input = new ClassPathResource("db/buildings.json").getInputStream()) {
      return objectMapper.readValue(input, BuildingCatalogSeed.class);
    } catch (IOException | JacksonException error) {
      throw new IllegalStateException("Cannot read building catalog seed", error);
    }
  }

  private static void applyBuilding(
      BuildingSeed seed, Building building, BuildingType type, WorldZone zone) {
    building.setDisplayName(seed.displayName());
    building.setBuildingType(type);
    building.setZone(zone);
    building.setStatus(WorldStatus.ACTIVE);
    building.setPosX(seed.posX());
    building.setPosY(seed.posY());
    building.setPosZ(seed.posZ());
    building.setRotX(seed.rotX());
    building.setRotY(seed.rotY());
    building.setRotZ(seed.rotZ());
    building.setScaleX(seed.scaleX());
    building.setScaleY(seed.scaleY());
    building.setScaleZ(seed.scaleZ());
    building.setWidth(seed.width());
    building.setDepth(seed.depth());
    if (seed.height() != null) {
      building.setHeight(seed.height());
    }
    building.setFacingSide(seed.facingSide());
    building.setFootprintRearZ(seed.footprintRearZ());
  }

  private void upsertEntrance(Building building, EntranceSeed seed) {
    BuildingEntrance entrance =
        buildingEntranceRepository
            .findByBuildingIdAndCode(building.getId(), seed.code())
            .orElseGet(
                () ->
                    BuildingEntrance.builder()
                        .building(building)
                        .world(building.getWorld())
                        .code(seed.code())
                        .build());
    entrance.setWorld(building.getWorld());
    entrance.setName(seed.name());
    entrance.setPrimary(true);
    entrance.setPosX(seed.posX());
    entrance.setPosY(seed.posY());
    entrance.setPosZ(seed.posZ());
    entrance.setFacingYaw(seed.facingYaw());
    entrance.setTriggerRadius(seed.triggerRadius());
    buildingEntranceRepository.save(entrance);
  }
}
