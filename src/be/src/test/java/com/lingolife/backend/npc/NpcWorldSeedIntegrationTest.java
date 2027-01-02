package com.lingolife.backend.npc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.npc.entity.NpcKnowledge;
import com.lingolife.backend.npc.repository.NpcJobAssignmentRepository;
import com.lingolife.backend.npc.repository.NpcKnowledgeRepository;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.repository.NpcRoleRepository;
import com.lingolife.backend.npc.service.NpcBootstrapService;
import com.lingolife.backend.npc.service.NpcCatalogService;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.world.enums.SpawnType;
import com.lingolife.backend.world.repository.BuildingRepository;
import com.lingolife.backend.world.repository.SceneRepository;
import com.lingolife.backend.world.repository.SpawnPointRepository;
import com.lingolife.backend.world.repository.WorldRepository;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@TestPropertySource(
    properties = {
      "spring.datasource.url=jdbc:h2:mem:lingolife_npc_seed_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
      "spring.datasource.username=sa",
      "spring.datasource.password=",
      "spring.datasource.driver-class-name=org.h2.Driver",
      "spring.jpa.hibernate.ddl-auto=create-drop",
      "spring.sql.init.mode=never",
      "app.bootstrap.enabled=true",
      "app.bootstrap.admin.enabled=false"
    })
class NpcWorldSeedIntegrationTest {

  @Test
  void adminCatalogRequiresContentPermissionAndIncludesSceneBindings() throws Exception {
    mvc.perform(get("/admin/npcs")).andExpect(status().isUnauthorized());
    mvc.perform(
            get("/admin/npcs")
                .with(jwt().authorities(new SimpleGrantedAuthority(PermissionCodes.WORLD_ENTER))))
        .andExpect(status().isForbidden());
    mvc.perform(
            get("/admin/npcs")
                .with(
                    jwt()
                        .authorities(
                            new SimpleGrantedAuthority(PermissionCodes.ADMIN_CONTENT_MANAGE))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.length()").value(80))
        .andExpect(jsonPath("$.data[0].sceneCode").isString())
        .andExpect(jsonPath("$.data[0].active").isBoolean());
  }

  @MockitoBean private CognitoIdentityProviderClient cognitoClient;

  @MockitoBean private JwtDecoder jwtDecoder;

  @Autowired private NpcBootstrapService npcBootstrapService;

  @Autowired private NpcCatalogService npcCatalogService;

  @Autowired private NpcRepository npcRepository;

  @Autowired private NpcRoleRepository roleRepository;

  @Autowired private NpcKnowledgeRepository knowledgeRepository;

  @Autowired private NpcJobAssignmentRepository jobAssignmentRepository;

  @Autowired private SpawnPointRepository spawnPointRepository;

  @Autowired private SceneRepository sceneRepository;

  @Autowired private BuildingRepository buildingRepository;

  @Autowired private WorldRepository worldRepository;

  @Autowired private MockMvc mvc;

  @Test
  @Transactional
  void repeatedBootstrapKeepsStableNpcRolesSpawnsAndSceneLinks() {
    assertEquals(35, buildingRepository.count());
    assertEquals(36, sceneRepository.count());
    assertEquals(53, roleRepository.count());
    assertEquals(80, npcRepository.count());
    assertEquals(185, knowledgeRepository.count());
    assertEquals(2, jobAssignmentRepository.count());
    var jobAssignments = jobAssignmentRepository.findAll();
    assertTrue(
        jobAssignments.stream()
            .anyMatch(
                assignment ->
                    assignment.getNpc().getNpcCode().equals("CAFE_BARISTA_LEO_01")
                        && assignment.getRole().getRoleCode().equals("JUNIPER_CAFE_BARISTA")));
    assertTrue(
        jobAssignments.stream()
            .anyMatch(
                assignment ->
                    assignment.getNpc().getNpcCode().equals("CAFE_SERVER_MAYA_01")
                        && assignment.getRole().getRoleCode().equals("JUNIPER_CAFE_SERVER")));
    assertEquals(
        80,
        spawnPointRepository.findAll().stream()
            .filter(spawn -> spawn.getSpawnType() == SpawnType.NPC_SPAWN)
            .count());

    long npcCount = npcRepository.count();
    long roleCount = roleRepository.count();
    long spawnCount = spawnPointRepository.count();
    long knowledgeCount = knowledgeRepository.count();
    long jobAssignmentCount = jobAssignmentRepository.count();
    Set<String> codes = new HashSet<>();
    for (Npc npc : npcRepository.findAll()) {
      assertTrue(codes.add(npc.getNpcCode()));
      assertNotNull(npc.getSpawnPoint());
      assertEquals(npc.getScene().getId(), npc.getSpawnPoint().getScene().getId());
      assertTrue(npc.getModelKey().equals("resident"));
      if (npc.getBuilding() != null) {
        assertEquals(npc.getBuilding().getId(), npc.getScene().getBuildingId());
      }
    }
    var seededNpcs = npcRepository.findAll();
    for (int first = 0; first < seededNpcs.size(); first++) {
      for (int second = first + 1; second < seededNpcs.size(); second++) {
        Npc left = seededNpcs.get(first);
        Npc right = seededNpcs.get(second);
        if (left.getScene().getId().equals(right.getScene().getId())) {
          double distance =
              Math.hypot(
                  left.getSpawnPoint().getPosX() - right.getSpawnPoint().getPosX(),
                  left.getSpawnPoint().getPosZ() - right.getSpawnPoint().getPosZ());
          assertTrue(distance >= 0.55, "NPC spawn points overlap: " + left.getNpcCode());
        }
      }
    }

    var cafeBuilding = buildingRepository.findByCode("cafe").orElseThrow();
    NpcKnowledge catalogKnowledge =
        knowledgeRepository
            .findByBuildingIdAndTopicAndLanguage(
                cafeBuilding.getId(), "CAFE_CATALOG_SOURCE_POLICY_V2", "en-US")
            .orElseThrow();
    assertTrue(catalogKnowledge.getContent().contains("active Juniper catalog"));
    catalogKnowledge.setContent("Operator-maintained café catalog instructions.");
    knowledgeRepository.saveAndFlush(catalogKnowledge);

    npcBootstrapService.seedConfiguredNpcs();

    assertEquals(npcCount, npcRepository.count());
    assertEquals(roleCount, roleRepository.count());
    assertEquals(spawnCount, spawnPointRepository.count());
    assertEquals(knowledgeCount, knowledgeRepository.count());
    assertEquals(jobAssignmentCount, jobAssignmentRepository.count());
    assertEquals(
        "Operator-maintained café catalog instructions.",
        knowledgeRepository
            .findByBuildingIdAndTopicAndLanguage(
                cafeBuilding.getId(), "CAFE_CATALOG_SOURCE_POLICY_V2", "en-US")
            .orElseThrow()
            .getContent());
    assertTrue(
        knowledgeRepository
            .findByBuildingIdAndTopicAndLanguage(
                cafeBuilding.getId(), "CAFE_FACTUAL_LIMITS_V2", "en-US")
            .orElseThrow()
            .getContent()
            .contains("never give a safety guarantee"));
    assertTrue(
        knowledgeRepository
            .findByBuildingIdAndTopicAndLanguage(
                cafeBuilding.getId(), "CAFE_POLICY_BOUNDARY_V2", "ja-JP")
            .isPresent());
    assertTrue(
        knowledgeRepository
            .findByBuildingIdAndTopicAndLanguage(
                cafeBuilding.getId(), "CAFE_POLICY_BOUNDARY_V2", "zh-CN")
            .isPresent());
    assertTrue(
        knowledgeRepository
            .findByBuildingIdAndTopicAndLanguage(
                cafeBuilding.getId(), "CAFE_INGREDIENT_QUERY_V1", "ja-JP")
            .isPresent());
    var dialogueScripts =
        npcCatalogService.findDialogueScriptsByBuilding(cafeBuilding.getId(), "vi");
    assertEquals(26, dialogueScripts.size());
    assertTrue(
        dialogueScripts.stream()
            .anyMatch(
                script ->
                    script.stage().equals("DIALOGUE_SCRIPT_ORDER_REQUEST")
                        && script.content().contains("{item}")
                        && script.language().equals("vi-VN")));
    assertEquals(
        3,
        dialogueScripts.stream()
            .filter(script -> script.stage().equals("DIALOGUE_SCRIPT_QUICK_STARTER"))
            .count());
    var japaneseDialogueScripts =
        npcCatalogService.findDialogueScriptsByBuilding(cafeBuilding.getId(), "ja");
    var chineseDialogueScripts =
        npcCatalogService.findDialogueScriptsByBuilding(cafeBuilding.getId(), "zh-CN");
    assertEquals(20, japaneseDialogueScripts.size());
    assertEquals(20, chineseDialogueScripts.size());
    assertTrue(
        japaneseDialogueScripts.stream().allMatch(script -> script.language().equals("ja-JP")));
    assertTrue(
        chineseDialogueScripts.stream().allMatch(script -> script.language().equals("zh-CN")));
  }

  @Test
  void apiRequiresWorldPermissionAndReturnsSameStaticDirectoryOnRepeat() throws Exception {
    var world = worldRepository.findByCode("maple-city").orElseThrow();
    var scene = sceneRepository.findByCode("maple-street").orElseThrow();
    var first = npcCatalogService.findActiveByWorldAndScene(world.getId(), scene.getId());
    var second = npcCatalogService.findActiveByWorldAndScene(world.getId(), scene.getId());
    assertEquals(12, first.size());
    assertEquals(first, second);
    assertNotEquals(first.getFirst().id(), first.getLast().id());

    mvc.perform(get("/worlds/{worldId}/scenes/{sceneId}/npcs", world.getId(), scene.getId()))
        .andExpect(status().isUnauthorized());
    mvc.perform(
            get("/worlds/{worldId}/scenes/{sceneId}/npcs", world.getId(), scene.getId())
                .with(jwt().authorities(new SimpleGrantedAuthority("WORLD_ENTER"))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.length()").value(12))
        .andExpect(jsonPath("$.data[0].id").isNumber())
        .andExpect(jsonPath("$.data[0].npcCode").value("CITY_OUTDOOR_CLERK_005"))
        .andExpect(jsonPath("$.data[0].position.y").value(0))
        .andExpect(jsonPath("$.data[0].modelKey").value("resident"));

    var cafe = sceneRepository.findByCode("cafe").orElseThrow();
    assertEquals(
        5, npcCatalogService.findActiveByWorldAndScene(world.getId(), cafe.getId()).size());
    mvc.perform(
            get("/worlds/{worldId}/scenes/code/{sceneCode}/npcs", world.getId(), "maple-street")
                .with(jwt().authorities(new SimpleGrantedAuthority("WORLD_ENTER"))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.length()").value(12));
  }
}
