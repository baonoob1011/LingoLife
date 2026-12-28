package com.lingolife.backend.interior.service.impl;

import com.lingolife.backend.interior.domain.InteriorSeedCatalog;
import com.lingolife.backend.interior.entity.BuildingFloor;
import com.lingolife.backend.interior.entity.ObjectCategory;
import com.lingolife.backend.interior.entity.ObjectDefinition;
import com.lingolife.backend.interior.entity.ObjectInstance;
import com.lingolife.backend.interior.entity.SceneZone;
import com.lingolife.backend.interior.repository.BuildingFloorRepository;
import com.lingolife.backend.interior.repository.ObjectCategoryRepository;
import com.lingolife.backend.interior.repository.ObjectDefinitionRepository;
import com.lingolife.backend.interior.repository.ObjectInstanceRepository;
import com.lingolife.backend.interior.repository.SceneZoneRepository;
import com.lingolife.backend.interior.service.InteriorSeedService;
import com.lingolife.backend.world.repository.BuildingRepository;
import com.lingolife.backend.world.repository.SceneRepository;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
public class InteriorSeedServiceImpl implements InteriorSeedService {
  private final JsonMapper json;

  private final SceneRepository scenes;

  private final BuildingRepository buildings;

  private final BuildingFloorRepository floors;

  private final SceneZoneRepository zones;

  private final ObjectCategoryRepository categories;

  private final ObjectDefinitionRepository definitions;

  private final ObjectInstanceRepository instances;

  @Override
  @Transactional
  public void seed() {
    var catalog = readCatalog();
    var category =
        categories
            .findByCode("INTERIOR_FURNITURE")
            .orElseGet(
                () ->
                    categories.save(
                        ObjectCategory.builder()
                            .code("INTERIOR_FURNITURE")
                            .name("Interior furniture")
                            .build()));
    Map<String, ObjectDefinition> definitionsByCode = new HashMap<>();
    for (var item : catalog.definitions()) {
      var definition =
          definitions
              .findByCode(item.code())
              .orElseGet(
                  () ->
                      definitions.save(
                          ObjectDefinition.builder()
                              .code(item.code())
                              .name(item.name())
                              .category(category)
                              .status("ACTIVE")
                              .schemaVersion(1)
                              .defaultProperties(
                                  item.halfX() == null
                                      ? Map.of("renderer", item.renderer())
                                      : Map.of(
                                          "renderer",
                                          item.renderer(),
                                          "collider",
                                          Map.of("halfX", item.halfX(), "halfZ", item.halfZ())))
                              .build()));
      definitionsByCode.put(item.code(), definition);
    }
    for (var spec : catalog.scenes()) {
      var scene = scenes.findByCode(spec.code()).orElseThrow();
      if (scene.getBuildingId() == null) {
        throw new IllegalStateException("Interior scene has no building");
      }
      var building = buildings.findById(scene.getBuildingId()).orElseThrow();
      if (!building.getWorld().getId().equals(scene.getWorld().getId())) {
        throw new IllegalStateException("Interior building belongs to another world");
      }
      var floor =
          floors.findByBuildingIdOrderByFloorNumberAsc(building.getId()).stream()
              .filter(f -> f.getFloorNumber() == 0)
              .findFirst()
              .orElseGet(
                  () ->
                      floors.save(
                          BuildingFloor.builder()
                              .building(building)
                              .code("ground")
                              .name("Ground floor")
                              .floorNumber(0)
                              .elevationY(0)
                              .ceilingHeight(spec.floorHeight())
                              .build()));
      if (scene.getFloorId() == null) {
        scene.setFloorId(floor.getId());
      }
      var existingZones = new HashMap<String, SceneZone>();
      for (var zone : zones.findBySceneIdOrderByCodeAsc(scene.getId())) {
        existingZones.put(zone.getCode(), zone);
      }
      for (var zone : spec.zones()) {
        var b = zone.bounds();
        existingZones.computeIfAbsent(
            zone.code(),
            code ->
                zones.save(
                    SceneZone.builder()
                        .scene(scene)
                        .code(code)
                        .name(zone.name())
                        .zoneType(zone.type())
                        .minX(b.get(0))
                        .minY(b.get(1))
                        .minZ(b.get(2))
                        .maxX(b.get(3))
                        .maxY(b.get(4))
                        .maxZ(b.get(5))
                        .build()));
      }
      var existing = new HashMap<String, ObjectInstance>();
      for (var item : instances.findSceneLayout(scene.getId())) {
        existing.put(item.getCode(), item);
      }
      for (var item : spec.instances()) {
        if (existing.containsKey(item.code())) {
          continue;
        }
        var p = item.position();
        var r = item.rotation();
        var s = item.scale();
        var definition = definitionsByCode.get(item.definition());
        var zone = existingZones.get(item.zone());
        if (definition == null || zone == null) {
          throw new IllegalStateException("Invalid interior seed reference");
        }
        var parent = item.parent() == null ? null : existing.get(item.parent());
        if (item.parent() != null && parent == null) {
          throw new IllegalStateException("Invalid interior seed parent");
        }
        var saved =
            instances.save(
                ObjectInstance.builder()
                    .scene(scene)
                    .code(item.code())
                    .name(item.code())
                    .objectDefinition(definition)
                    .sceneZone(zone)
                    .parentInstance(parent)
                    .coordinateSpace(parent == null ? "SCENE" : "LOCAL")
                    .status("ACTIVE")
                    .posX(p.get(0))
                    .posY(p.get(1))
                    .posZ(p.get(2))
                    .rotX(r.get(0))
                    .rotY(r.get(1))
                    .rotZ(r.get(2))
                    .scaleX(s.get(0))
                    .scaleY(s.get(1))
                    .scaleZ(s.get(2))
                    .propertyOverrides(
                        item.category() == null
                            ? item.properties()
                            : Map.of("catalogCategory", item.category()))
                    .build());
        existing.put(item.code(), saved);
      }
    }
  }

  private InteriorSeedCatalog readCatalog() {
    try (var input = new ClassPathResource("db/interior-layouts.json").getInputStream()) {
      return json.readValue(input, InteriorSeedCatalog.class);
    } catch (IOException error) {
      throw new IllegalStateException("Cannot read interior seed", error);
    }
  }
}
