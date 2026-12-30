package com.lingolife.backend.world.config;

import com.lingolife.backend.world.entity.Building;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.entity.SceneTransition;
import com.lingolife.backend.world.entity.SpawnPoint;
import com.lingolife.backend.world.entity.World;
import com.lingolife.backend.world.enums.SceneType;
import com.lingolife.backend.world.enums.SpawnType;
import com.lingolife.backend.world.enums.TransitionType;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.repository.BuildingRepository;
import com.lingolife.backend.world.repository.SceneRepository;
import com.lingolife.backend.world.repository.SceneTransitionRepository;
import com.lingolife.backend.world.repository.SpawnPointRepository;
import com.lingolife.backend.world.repository.WorldRepository;
import com.lingolife.backend.world.service.BuildingImportService;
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
@Order(3)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.bootstrap.enabled", havingValue = "true", matchIfMissing = true)
public class WorldBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG = LoggerFactory.getLogger(WorldBootstrapRunner.class);

  public static final String DEFAULT_WORLD_CODE = "maple-city";

  public static final String DEFAULT_OUTDOOR_SCENE_CODE = "maple-street";

  private final WorldRepository worldRepository;

  private final BuildingRepository buildingRepository;

  private final SceneRepository sceneRepository;

  private final SpawnPointRepository spawnPointRepository;

  private final SceneTransitionRepository sceneTransitionRepository;

  private final BuildingImportService buildingImportService;

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    World mapleCity =
        worldRepository
            .findByCode(DEFAULT_WORLD_CODE)
            .orElseGet(
                () ->
                    worldRepository.save(
                        World.builder()
                            .code(DEFAULT_WORLD_CODE)
                            .name("Maple City")
                            .minX(-120.0)
                            .minY(-10.0)
                            .minZ(-120.0)
                            .maxX(140.0)
                            .maxY(40.0)
                            .maxZ(120.0)
                            .spawnX(-4.356)
                            .spawnY(0.0)
                            .spawnZ(-3.65)
                            .dayCycleDurationSeconds(300)
                            .dayCycleEpochMs(System.currentTimeMillis())
                            .build()));

    if (mapleCity.getMaxX() < 140.0) {
      mapleCity.setMaxX(140.0);
      worldRepository.save(mapleCity);
    }

    if (mapleCity.getDayCycleDurationSeconds() == null
        || mapleCity.getDayCycleDurationSeconds() <= 0
        || mapleCity.getDayCycleEpochMs() == null
        || mapleCity.getDayCycleEpochMs() <= 0L) {
      if (mapleCity.getDayCycleDurationSeconds() == null
          || mapleCity.getDayCycleDurationSeconds() <= 0) {
        mapleCity.setDayCycleDurationSeconds(300);
      }
      if (mapleCity.getDayCycleEpochMs() == null || mapleCity.getDayCycleEpochMs() <= 0L) {
        mapleCity.setDayCycleEpochMs(System.currentTimeMillis());
      }
      worldRepository.save(mapleCity);
    }

    buildingImportService.importCatalog(mapleCity);

    Scene outdoor =
        sceneRepository
            .findByCode(DEFAULT_OUTDOOR_SCENE_CODE)
            .orElseGet(
                () ->
                    sceneRepository.save(
                        Scene.builder()
                            .code(DEFAULT_OUTDOOR_SCENE_CODE)
                            .name("Maple Street")
                            .sceneType(SceneType.OUTDOOR)
                            .world(mapleCity)
                            .minX(-120.0)
                            .minY(-10.0)
                            .minZ(-120.0)
                            .maxX(140.0)
                            .maxY(40.0)
                            .maxZ(120.0)
                            .build()));

    if (outdoor.getMaxX() < 140.0) {
      outdoor.setMaxX(140.0);
      sceneRepository.save(outdoor);
    }

    SpawnPoint mainEntry =
        ensureSpawn(outdoor, "MAPLE_MAIN_ENTRY", SpawnType.PLAYER_ENTRY, -4.356, 0.0, -3.65, 0.0);

    for (Building building :
        buildingRepository.findByWorldCodeAndStatusOrderByCodeAsc(
            mapleCity.getCode(), WorldStatus.ACTIVE)) {
      Scene interiorScene =
          sceneRepository
              .findByCode(building.getCode())
              .orElseGet(
                  () ->
                      sceneRepository.save(
                          Scene.builder()
                              .code(building.getCode())
                              .name(building.getDisplayName())
                              .sceneType(sceneTypeFor(building.getCode()))
                              .world(mapleCity)
                              .buildingId(building.getId())
                              .minX(-40.0)
                              .minY(-5.0)
                              .minZ(-40.0)
                              .maxX(40.0)
                              .maxY(20.0)
                              .maxZ(40.0)
                              .build()));

      if (!interiorScene.getWorld().getId().equals(mapleCity.getId())
          || (interiorScene.getBuildingId() != null
              && !interiorScene.getBuildingId().equals(building.getId()))) {
        throw new IllegalStateException(
            "Interior scene does not match building " + building.getCode());
      }
      interiorScene.setBuildingId(building.getId());
      sceneRepository.save(interiorScene);

      SpawnPoint interiorEntry =
          ensureSpawn(
              interiorScene,
              building.getCode().toUpperCase().replace('-', '_') + "_ENTRY",
              SpawnType.PLAYER_ENTRY,
              0.0,
              0.0,
              3.0,
              0.0);

      buildingImportService.linkInterior(building.getCode(), interiorScene, interiorEntry);

      ensureTransition(
          "ENTER_" + building.getCode().toUpperCase().replace('-', '_'),
          TransitionType.ENTER_BUILDING,
          "Enter " + building.getDisplayName(),
          0.0,
          0.0,
          0.0,
          200.0,
          outdoor,
          interiorScene,
          interiorEntry);

      ensureTransition(
          "EXIT_" + building.getCode().toUpperCase().replace('-', '_'),
          TransitionType.EXIT_BUILDING,
          "Exit to Maple Street",
          0.0,
          0.0,
          0.0,
          200.0,
          interiorScene,
          outdoor,
          mainEntry);
    }

    LOG.info(
        "Verified Maple City world, outdoor scene, and {} building scenes",
        buildingRepository
            .findByWorldCodeAndStatusOrderByCodeAsc(mapleCity.getCode(), WorldStatus.ACTIVE)
            .size());
  }

  private SceneType sceneTypeFor(String buildingCode) {
    return switch (buildingCode) {
      case "cafe", "market", "pharmacy", "gas-station" -> SceneType.INTERIOR_CUSTOM;
      case "cinema" -> SceneType.AUDITORIUM;
      default -> SceneType.INTERIOR_GLB;
    };
  }

  private SpawnPoint ensureSpawn(
      Scene scene, String code, SpawnType type, double x, double y, double z, double rotY) {
    return spawnPointRepository
        .findBySceneIdAndCode(scene.getId(), code)
        .orElseGet(
            () ->
                spawnPointRepository.save(
                    SpawnPoint.builder()
                        .code(code)
                        .spawnType(type)
                        .scene(scene)
                        .posX(x)
                        .posY(y)
                        .posZ(z)
                        .rotY(rotY)
                        .build()));
  }

  private void ensureTransition(
      String code,
      TransitionType type,
      String promptLabel,
      double triggerX,
      double triggerY,
      double triggerZ,
      double triggerRadius,
      Scene fromScene,
      Scene toScene,
      SpawnPoint targetSpawn) {
    sceneTransitionRepository
        .findByCode(code)
        .orElseGet(
            () ->
                sceneTransitionRepository.save(
                    SceneTransition.builder()
                        .code(code)
                        .transitionType(type)
                        .promptLabel(promptLabel)
                        .triggerX(triggerX)
                        .triggerY(triggerY)
                        .triggerZ(triggerZ)
                        .triggerRadius(triggerRadius)
                        .fromScene(fromScene)
                        .toScene(toScene)
                        .targetSpawnPoint(targetSpawn)
                        .build()));
  }
}
