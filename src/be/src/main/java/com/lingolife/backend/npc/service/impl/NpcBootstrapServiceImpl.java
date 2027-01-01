package com.lingolife.backend.npc.service.impl;

import com.lingolife.backend.npc.domain.CafeNpcBusinessSeed;
import com.lingolife.backend.npc.domain.NpcCatalogSeed;
import com.lingolife.backend.npc.domain.NpcCatalogSeed.NpcSeed;
import com.lingolife.backend.npc.domain.NpcCatalogSeed.RoleSeed;
import com.lingolife.backend.npc.domain.NpcRouteCatalog;
import com.lingolife.backend.npc.domain.NpcSidewalkGraph;
import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.npc.entity.NpcJobAssignment;
import com.lingolife.backend.npc.entity.NpcKnowledge;
import com.lingolife.backend.npc.entity.NpcRole;
import com.lingolife.backend.npc.entity.NpcRoutine;
import com.lingolife.backend.npc.entity.NpcRoutineStep;
import com.lingolife.backend.npc.entity.NpcWaypoint;
import com.lingolife.backend.npc.enums.NpcType;
import com.lingolife.backend.npc.repository.NpcJobAssignmentRepository;
import com.lingolife.backend.npc.repository.NpcKnowledgeRepository;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.repository.NpcRoleRepository;
import com.lingolife.backend.npc.repository.NpcRoutineRepository;
import com.lingolife.backend.npc.repository.NpcRoutineStepRepository;
import com.lingolife.backend.npc.repository.NpcWaypointRepository;
import com.lingolife.backend.npc.service.NpcBootstrapService;
import com.lingolife.backend.world.entity.Building;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.entity.SpawnPoint;
import com.lingolife.backend.world.enums.SpawnType;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.repository.BuildingRepository;
import com.lingolife.backend.world.repository.SceneRepository;
import com.lingolife.backend.world.repository.SpawnPointRepository;
import java.io.IOException;
import java.io.InputStream;
import java.sql.Statement;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
public class NpcBootstrapServiceImpl implements NpcBootstrapService {

  private static final String CATALOG_PATH = "db/npcs.json";

  private static final String SIDEWALK_PATH = "db/npc-sidewalk-graph.json";

  private static final String ROUTES_PATH = "db/npc-routes.json";

  private static final String CAFE_BUSINESS_PATH = "db/cafe-business-knowledge.json";

  private static final String CAFE_BUILDING_CODE = "cafe";

  private static final int SEED_LOCK_NAMESPACE = 71002;

  private static final int SEED_LOCK_KEY = 1;

  private final JsonMapper objectMapper;

  private final JdbcTemplate jdbcTemplate;

  private final NpcRoleRepository npcRoleRepository;

  private final NpcJobAssignmentRepository npcJobAssignmentRepository;

  private final NpcKnowledgeRepository npcKnowledgeRepository;

  private final NpcRepository npcRepository;

  private final NpcWaypointRepository npcWaypointRepository;

  private final NpcRoutineRepository npcRoutineRepository;

  private final NpcRoutineStepRepository npcRoutineStepRepository;

  private final SceneRepository sceneRepository;

  private final BuildingRepository buildingRepository;

  private final SpawnPointRepository spawnPointRepository;

  @Override
  @Transactional
  public void seedConfiguredNpcs() {
    acquireSeedLock();
    NpcCatalogSeed catalog = readCatalog();
    validateCatalog(catalog);
    for (RoleSeed roleSeed : catalog.roles()) {
      ensureRole(roleSeed);
    }
    ensureSidewalkWaypoints();
    for (NpcSeed npcSeed : catalog.npcs()) {
      ensureNpc(npcSeed, catalog.coordinateSystem());
    }
    ensureRoutes();
    ensureCafeBusinessKnowledge();
  }

  private void acquireSeedLock() {
    jdbcTemplate.execute(
        (ConnectionCallback<Void>)
            connection -> {
              if (!"PostgreSQL"
                  .equalsIgnoreCase(connection.getMetaData().getDatabaseProductName())) {
                return null;
              }
              try (Statement statement = connection.createStatement()) {
                statement.execute(
                    "SELECT pg_advisory_xact_lock("
                        + SEED_LOCK_NAMESPACE
                        + ", "
                        + SEED_LOCK_KEY
                        + ")");
              }
              return null;
            });
  }

  private NpcCatalogSeed readCatalog() {
    try (InputStream input = new ClassPathResource(CATALOG_PATH).getInputStream()) {
      return objectMapper.readValue(input, NpcCatalogSeed.class);
    } catch (IOException | JacksonException error) {
      throw new IllegalStateException("Cannot read NPC world seed catalog", error);
    }
  }

  private void ensureSidewalkWaypoints() {
    NpcSidewalkGraph graph;
    try (InputStream input = new ClassPathResource(SIDEWALK_PATH).getInputStream()) {
      graph = objectMapper.readValue(input, NpcSidewalkGraph.class);
    } catch (IOException | JacksonException error) {
      throw new IllegalStateException("Cannot read NPC sidewalk graph", error);
    }
    Scene scene =
        sceneRepository
            .findByCodeWithWorld(graph.sceneCode())
            .orElseThrow(() -> new IllegalStateException("Missing NPC sidewalk scene"));
    for (NpcSidewalkGraph.Node node : graph.nodes()) {
      if (!Double.isFinite(node.x())
          || !Double.isFinite(node.y())
          || !Double.isFinite(node.z())
          || node.x() < scene.getMinX()
          || node.x() > scene.getMaxX()
          || node.z() < scene.getMinZ()
          || node.z() > scene.getMaxZ()) {
        throw new IllegalStateException(
            "NPC sidewalk waypoint is outside its scene: " + node.code());
      }
      if (npcWaypointRepository
          .findBySceneIdAndWaypointCode(scene.getId(), node.code())
          .isEmpty()) {
        npcWaypointRepository.save(
            NpcWaypoint.builder()
                .scene(scene)
                .positionX(node.x())
                .positionY(node.y())
                .positionZ(node.z())
                .rotationY(0)
                .priority(0)
                .waypointCode(node.code())
                .waypointName(node.code())
                .waypointType("PATROL_POINT")
                .build());
      }
    }
  }

  private void ensureRoutes() {
    NpcRouteCatalog catalog;
    try (InputStream input = new ClassPathResource(ROUTES_PATH).getInputStream()) {
      catalog = objectMapper.readValue(input, NpcRouteCatalog.class);
    } catch (IOException | JacksonException error) {
      throw new IllegalStateException("Cannot read NPC route catalog", error);
    }
    Scene scene =
        sceneRepository
            .findByCodeWithWorld(catalog.sceneCode())
            .orElseThrow(() -> new IllegalStateException("Missing NPC route scene"));
    for (NpcRouteCatalog.Route route : catalog.routes()) {
      Npc npc =
          npcRepository
              .findByNpcCode(route.npcCode())
              .orElseThrow(
                  () -> new IllegalStateException("Missing NPC route owner: " + route.npcCode()));
      if (!npc.isActive()) {
        continue;
      }
      if (!npc.getScene().getId().equals(scene.getId())
          || route.waypointCodes() == null
          || route.waypointCodes().size() < 2) {
        throw new IllegalStateException("Invalid NPC route: " + route.npcCode());
      }
      NpcRoutine routine =
          npcRoutineRepository
              .findByRoleIdAndRoutineCode(npc.getRole().getId(), route.routineCode())
              .orElseGet(
                  () ->
                      npcRoutineRepository.save(
                          NpcRoutine.builder()
                              .role(npc.getRole())
                              .routineCode(route.routineCode())
                              .routineName(npc.getName() + " sidewalk patrol")
                              .description("Existing Maple Street pedestrian graph route")
                              .build()));
      if (!npcRoutineStepRepository
          .findByRoutineIdOrderBySequenceNumber(routine.getId())
          .isEmpty()) {
        continue;
      }
      int sequence = 1;
      for (String waypointCode : route.waypointCodes()) {
        if (npcWaypointRepository
            .findBySceneIdAndWaypointCode(scene.getId(), waypointCode)
            .isEmpty()) {
          throw new IllegalStateException("Missing NPC route waypoint: " + waypointCode);
        }
        npcRoutineStepRepository.save(
            NpcRoutineStep.builder()
                .routine(routine)
                .sequenceNumber(sequence++)
                .activity("WORKING")
                .durationSeconds(1)
                .waypointSelector("PATROL_POINT")
                .waypointTag(waypointCode)
                .build());
      }
    }
  }

  private void validateCatalog(NpcCatalogSeed catalog) {
    Set<String> roleCodes = new HashSet<>();
    for (RoleSeed role : catalog.roles()) {
      if (role.roleCode() == null || !roleCodes.add(role.roleCode())) {
        throw new IllegalStateException("NPC role seed code is blank or duplicated");
      }
    }
    Set<String> npcCodes = new HashSet<>();
    for (NpcSeed npc : catalog.npcs()) {
      if (npc.npcCode() == null || !npcCodes.add(npc.npcCode())) {
        throw new IllegalStateException("NPC seed code is blank or duplicated");
      }
      if (!roleCodes.contains(npc.roleCode())) {
        throw new IllegalStateException("NPC seed references an unknown role: " + npc.npcCode());
      }
    }
  }

  private void ensureRole(RoleSeed seed) {
    if (npcRoleRepository.findByRoleCode(seed.roleCode()).isPresent()) {
      return;
    }
    npcRoleRepository.save(
        NpcRole.builder()
            .roleCode(seed.roleCode())
            .roleName(seed.roleName())
            .description(seed.description())
            .systemPrompt(seed.systemPrompt())
            .build());
  }

  private void ensureCafeBusinessKnowledge() {
    CafeNpcBusinessSeed seed = readCafeBusinessSeed();
    Building building =
        buildingRepository
            .findByCode(CAFE_BUILDING_CODE)
            .orElseThrow(() -> new IllegalStateException("Missing café building"));
    Scene scene =
        sceneRepository
            .findByCodeWithWorld(CAFE_BUILDING_CODE)
            .orElseThrow(() -> new IllegalStateException("Missing café scene"));
    if (!building.getId().equals(scene.getBuildingId())
        || building.getStatus() != WorldStatus.ACTIVE
        || scene.getStatus() != WorldStatus.ACTIVE
        || scene.getWorld().getStatus() != WorldStatus.ACTIVE) {
      throw new IllegalStateException("Café building and scene are not active and consistent");
    }

    for (RoleSeed roleSeed : seed.roles()) {
      ensureRole(roleSeed);
    }
    Map<String, NpcRole> rolesByCode = new HashMap<>();
    for (RoleSeed roleSeed : seed.roles()) {
      NpcRole role =
          npcRoleRepository
              .findByRoleCode(roleSeed.roleCode())
              .orElseThrow(() -> new IllegalStateException("Missing café NPC role"));
      rolesByCode.put(roleSeed.roleCode(), role);
    }

    for (CafeNpcBusinessSeed.KnowledgeSeed knowledge : seed.buildingKnowledge()) {
      ensureBuildingKnowledge(building, knowledge);
    }
    for (CafeNpcBusinessSeed.RoleKnowledgeSeed roleKnowledge : seed.roleKnowledge()) {
      var role = rolesByCode.get(roleKnowledge.roleCode());
      if (role == null) {
        throw new IllegalStateException("Café knowledge references an unknown role");
      }
      ensureRoleKnowledge(role, roleKnowledge.knowledge());
    }
    for (CafeNpcBusinessSeed.JobAssignmentSeed assignment : seed.jobAssignments()) {
      if (!scene.getCode().equals(assignment.sceneCode())) {
        throw new IllegalStateException("Café employee assignment references another scene");
      }
      var npc =
          npcRepository
              .findByNpcCode(assignment.npcCode())
              .filter(candidate -> candidate.isActive())
              .filter(
                  candidate ->
                      candidate.getBuilding() != null
                          && building.getId().equals(candidate.getBuilding().getId()))
              .filter(candidate -> scene.getId().equals(candidate.getScene().getId()))
              .orElseThrow(() -> new IllegalStateException("Missing active café employee NPC"));
      var role = rolesByCode.get(assignment.roleCode());
      if (role == null) {
        throw new IllegalStateException("Café employee assignment references an unknown role");
      }
      if (!npcJobAssignmentRepository.existsByNpcIdAndRoleIdAndSceneId(
          npc.getId(), role.getId(), scene.getId())) {
        npcJobAssignmentRepository.save(
            NpcJobAssignment.builder().npc(npc).role(role).scene(scene).active(true).build());
      }
    }
  }

  private CafeNpcBusinessSeed readCafeBusinessSeed() {
    try (InputStream input = new ClassPathResource(CAFE_BUSINESS_PATH).getInputStream()) {
      return objectMapper.readValue(input, CafeNpcBusinessSeed.class);
    } catch (IOException | JacksonException error) {
      throw new IllegalStateException("Cannot read café NPC business seed", error);
    }
  }

  private void ensureBuildingKnowledge(Building building, CafeNpcBusinessSeed.KnowledgeSeed seed) {
    validateKnowledgeSeed(seed);
    if (npcKnowledgeRepository.existsByBuildingIdAndTopicAndLanguage(
        building.getId(), seed.topic(), seed.language())) {
      return;
    }
    npcKnowledgeRepository.save(
        NpcKnowledge.builder()
            .building(building)
            .topic(seed.topic())
            .content(seed.content())
            .language(seed.language())
            .category(seed.category())
            .tags(seed.tags())
            .priority(seed.priority())
            .sourceType(seed.sourceType())
            .sourceUrl(seed.sourceUrl())
            .sourceMarket(seed.sourceMarket())
            .verificationStatus(seed.verificationStatus())
            .verifiedAt(seed.verifiedAt())
            .effectiveFrom(seed.effectiveFrom())
            .effectiveUntil(seed.effectiveUntil())
            .active(true)
            .build());
  }

  private void ensureRoleKnowledge(NpcRole role, CafeNpcBusinessSeed.KnowledgeSeed seed) {
    validateKnowledgeSeed(seed);
    if (npcKnowledgeRepository.existsByRoleIdAndTopicAndLanguage(
        role.getId(), seed.topic(), seed.language())) {
      return;
    }
    npcKnowledgeRepository.save(
        NpcKnowledge.builder()
            .role(role)
            .topic(seed.topic())
            .content(seed.content())
            .language(seed.language())
            .category(seed.category())
            .tags(seed.tags())
            .priority(seed.priority())
            .sourceType(seed.sourceType())
            .sourceUrl(seed.sourceUrl())
            .sourceMarket(seed.sourceMarket())
            .verificationStatus(seed.verificationStatus())
            .verifiedAt(seed.verifiedAt())
            .effectiveFrom(seed.effectiveFrom())
            .effectiveUntil(seed.effectiveUntil())
            .active(true)
            .build());
  }

  private void validateKnowledgeSeed(CafeNpcBusinessSeed.KnowledgeSeed seed) {
    if (seed.topic() == null
        || seed.topic().isBlank()
        || seed.topic().length() > 100
        || seed.content() == null
        || seed.content().isBlank()
        || seed.language() == null
        || seed.language().isBlank()
        || seed.language().length() > 35
        || seed.category() == null
        || seed.category().isBlank()
        || seed.sourceType() == null
        || seed.sourceType().isBlank()
        || seed.verificationStatus() == null
        || seed.priority() < 0
        || (seed.effectiveFrom() != null
            && seed.effectiveUntil() != null
            && seed.effectiveUntil().isBefore(seed.effectiveFrom()))) {
      throw new IllegalStateException("Invalid café NPC knowledge seed");
    }
  }

  private void ensureNpc(NpcSeed seed, String coordinateSystem) {
    var existingNpc = npcRepository.findByNpcCode(seed.npcCode());
    if (existingNpc.isPresent()) {
      if (Boolean.FALSE.equals(seed.active()) && existingNpc.get().isActive()) {
        existingNpc.get().setActive(false);
      }
      return;
    }

    Scene scene =
        sceneRepository
            .findByCodeWithWorld(seed.sceneCode())
            .filter(candidate -> candidate.getStatus() == WorldStatus.ACTIVE)
            .filter(candidate -> candidate.getWorld().getStatus() == WorldStatus.ACTIVE)
            .orElseThrow(
                () -> new IllegalStateException("Missing active scene: " + seed.sceneCode()));
    if (!coordinateSystem.equals(scene.getWorld().getCoordinateSystem())) {
      throw new IllegalStateException("NPC seed coordinate system differs from its world");
    }
    validatePosition(seed, scene);

    Building building = resolveBuilding(seed, scene);
    NpcRole role =
        npcRoleRepository
            .findByRoleCode(seed.roleCode())
            .orElseThrow(() -> new IllegalStateException("Missing NPC role: " + seed.roleCode()));
    SpawnPoint spawnPoint = ensureSpawnPoint(seed, scene);

    npcRepository.save(
        Npc.builder()
            .npcCode(seed.npcCode())
            .name(seed.name())
            .npcType(NpcType.valueOf(seed.npcType()))
            .role(role)
            .scene(scene)
            .building(building)
            .spawnPoint(spawnPoint)
            .modelKey(seed.modelKey())
            .interactionRadius(seed.interactionRadius())
            .active(!Boolean.FALSE.equals(seed.active()))
            .description("Static NPC seeded from the current LifeLingo world layout.")
            .build());
  }

  private Building resolveBuilding(NpcSeed seed, Scene scene) {
    if (seed.buildingCode() == null) {
      if (scene.getBuildingId() != null) {
        throw new IllegalStateException(
            "Outdoor NPC seed uses a building scene: " + seed.npcCode());
      }
      return null;
    }
    Building building =
        buildingRepository
            .findByCode(seed.buildingCode())
            .orElseThrow(
                () -> new IllegalStateException("Missing building: " + seed.buildingCode()));
    if (!building.getWorld().getId().equals(scene.getWorld().getId())
        || !building.getId().equals(scene.getBuildingId())) {
      throw new IllegalStateException("NPC building and scene do not match: " + seed.npcCode());
    }
    return building;
  }

  private SpawnPoint ensureSpawnPoint(NpcSeed seed, Scene scene) {
    String spawnCode = seed.npcCode() + "_SPAWN";
    var existing = spawnPointRepository.findBySceneIdAndCode(scene.getId(), spawnCode);
    if (existing.isPresent()) {
      SpawnPoint spawnPoint = existing.get();
      if (spawnPoint.getSpawnType() != SpawnType.NPC_SPAWN) {
        throw new IllegalStateException(
            "NPC seed spawn code is already used by another spawn type");
      }
      return spawnPoint;
    }
    return spawnPointRepository.save(
        SpawnPoint.builder()
            .code(spawnCode)
            .spawnType(SpawnType.NPC_SPAWN)
            .scene(scene)
            .posX(seed.posX())
            .posY(seed.posY())
            .posZ(seed.posZ())
            .rotX(seed.rotX())
            .rotY(seed.rotY())
            .rotZ(seed.rotZ())
            .build());
  }

  private void validatePosition(NpcSeed seed, Scene scene) {
    if (!Double.isFinite(seed.posX())
        || !Double.isFinite(seed.posY())
        || !Double.isFinite(seed.posZ())
        || !Double.isFinite(seed.rotX())
        || !Double.isFinite(seed.rotY())
        || !Double.isFinite(seed.rotZ())
        || seed.posX() < scene.getMinX()
        || seed.posX() > scene.getMaxX()
        || seed.posY() < scene.getMinY()
        || seed.posY() > scene.getMaxY()
        || seed.posZ() < scene.getMinZ()
        || seed.posZ() > scene.getMaxZ()
        || seed.interactionRadius() <= 0
        || seed.modelKey() == null
        || seed.modelKey().isBlank()) {
      throw new IllegalStateException("Invalid NPC transform or render data: " + seed.npcCode());
    }
  }
}
