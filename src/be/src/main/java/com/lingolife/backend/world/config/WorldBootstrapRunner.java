package com.lingolife.backend.world.config;

import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.entity.SceneTransition;
import com.lingolife.backend.world.entity.SpawnPoint;
import com.lingolife.backend.world.entity.World;
import com.lingolife.backend.world.enums.SceneType;
import com.lingolife.backend.world.enums.SpawnType;
import com.lingolife.backend.world.enums.TransitionType;
import com.lingolife.backend.world.repository.SceneRepository;
import com.lingolife.backend.world.repository.SceneTransitionRepository;
import com.lingolife.backend.world.repository.SpawnPointRepository;
import com.lingolife.backend.world.repository.WorldRepository;
import com.lingolife.backend.world.service.BuildingImportService;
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
@Order(3)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.bootstrap.enabled", havingValue = "true", matchIfMissing = true)
public class WorldBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG = LoggerFactory.getLogger(WorldBootstrapRunner.class);

  public static final String DEFAULT_WORLD_CODE = "maple-city";
  public static final String DEFAULT_OUTDOOR_SCENE_CODE = "maple-street";

  private final WorldRepository worldRepository;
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
                            .maxX(120.0)
                            .maxY(40.0)
                            .maxZ(120.0)
                            .spawnX(-4.356)
                            .spawnY(0.0)
                            .spawnZ(-3.65)
                            .build()));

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
                            .maxX(120.0)
                            .maxY(40.0)
                            .maxZ(120.0)
                            .build()));

    SpawnPoint mainEntry =
        ensureSpawn(outdoor, "MAPLE_MAIN_ENTRY", SpawnType.PLAYER_ENTRY, -4.356, 0.0, -3.65, 0.0);

    List<InteriorSeed> interiors =
        List.of(
            new InteriorSeed("cafe", "Juniper Coffee", SceneType.INTERIOR_CUSTOM),
            new InteriorSeed("fast-food", "Maple Diner", SceneType.INTERIOR_GLB),
            new InteriorSeed("cinema", "CGV Cinema", SceneType.AUDITORIUM),
            new InteriorSeed("market", "Bach Hoa Xanh Market", SceneType.INTERIOR_CUSTOM),
            new InteriorSeed("pharmacy", "Long Chau Pharmacy", SceneType.INTERIOR_CUSTOM),
            new InteriorSeed("gas-station", "Maple Gas Station", SceneType.INTERIOR_CUSTOM),
            new InteriorSeed("library", "FPTU Library", SceneType.INTERIOR_GLB),
            new InteriorSeed("school", "English Academy", SceneType.INTERIOR_GLB),
            new InteriorSeed("home", "Maple Apartment", SceneType.INTERIOR_GLB));

    for (InteriorSeed interior : interiors) {
      Scene interiorScene =
          sceneRepository
              .findByCode(interior.code())
              .orElseGet(
                  () ->
                      sceneRepository.save(
                          Scene.builder()
                              .code(interior.code())
                              .name(interior.name())
                              .sceneType(interior.sceneType())
                              .world(mapleCity)
                              .minX(-40.0)
                              .minY(-5.0)
                              .minZ(-40.0)
                              .maxX(40.0)
                              .maxY(20.0)
                              .maxZ(40.0)
                              .build()));

      SpawnPoint interiorEntry =
          ensureSpawn(
              interiorScene,
              interior.code().toUpperCase().replace('-', '_') + "_ENTRY",
              SpawnType.PLAYER_ENTRY,
              0.0,
              0.0,
              3.0,
              0.0);

      buildingImportService.linkInterior(interior.code(), interiorScene, interiorEntry);

      ensureTransition(
          "ENTER_" + interior.code().toUpperCase().replace('-', '_'),
          TransitionType.ENTER_BUILDING,
          "Enter " + interior.name(),
          0.0,
          0.0,
          0.0,
          200.0,
          outdoor,
          interiorScene,
          interiorEntry);

      ensureTransition(
          "EXIT_" + interior.code().toUpperCase().replace('-', '_'),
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

    LOG.info("Verified Maple City world, scenes, spawn points, and transitions bootstrap data");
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

  private record InteriorSeed(String code, String name, SceneType sceneType) {}
}
