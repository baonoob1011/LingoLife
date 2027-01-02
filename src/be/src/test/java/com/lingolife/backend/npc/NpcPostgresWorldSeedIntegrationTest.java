package com.lingolife.backend.npc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lingolife.backend.npc.repository.NpcJobAssignmentRepository;
import com.lingolife.backend.npc.repository.NpcKnowledgeRepository;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.repository.NpcRoleRepository;
import com.lingolife.backend.npc.service.NpcBootstrapService;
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
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
class NpcPostgresWorldSeedIntegrationTest {

  @DynamicPropertySource
  static void configureDatabase(DynamicPropertyRegistry registry) {
    registry.add(
        "spring.datasource.url",
        () ->
            System.getenv()
                .getOrDefault("TEST_DATABASE_URL", "jdbc:postgresql://127.0.0.1:55479/postgres"));
    registry.add(
        "spring.datasource.username",
        () -> System.getenv().getOrDefault("TEST_DATABASE_USERNAME", "postgres"));
    registry.add(
        "spring.datasource.password",
        () -> System.getenv().getOrDefault("TEST_DATABASE_PASSWORD", ""));
  }

  @MockitoBean private CognitoIdentityProviderClient cognitoClient;

  @MockitoBean private JwtDecoder jwtDecoder;

  @Autowired private NpcBootstrapService npcBootstrapService;

  @Autowired private NpcRepository npcRepository;

  @Autowired private NpcRoleRepository roleRepository;

  @Autowired private NpcKnowledgeRepository knowledgeRepository;

  @Autowired private NpcJobAssignmentRepository jobAssignmentRepository;

  @Autowired private SpawnPointRepository spawnPointRepository;

  @Autowired private SceneRepository sceneRepository;

  @Autowired private BuildingRepository buildingRepository;

  @Autowired private WorldRepository worldRepository;

  @Autowired private JsonMapper objectMapper;

  @Autowired private MockMvc mvc;

  @Test
  @Transactional
  void postgresSeedIsIdempotentAndReturnsSameSceneDirectoryToTwoRequests() throws Exception {
    assertEquals(35, buildingRepository.count());
    assertEquals(36, sceneRepository.count());
    assertEquals(53, roleRepository.count());
    assertEquals(80, npcRepository.count());
    assertEquals(185, knowledgeRepository.count());
    assertEquals(2, jobAssignmentRepository.count());
    assertEquals(
        80,
        spawnPointRepository.findAll().stream()
            .filter(spawn -> spawn.getSpawnType() == SpawnType.NPC_SPAWN)
            .count());

    Set<String> codes = new HashSet<>();
    npcRepository
        .findAll()
        .forEach(
            npc -> {
              assertTrue(codes.add(npc.getNpcCode()));
              assertNotNull(npc.getSpawnPoint());
              assertEquals(npc.getScene().getId(), npc.getSpawnPoint().getScene().getId());
              if (npc.getBuilding() == null) {
                assertTrue(npc.getScene().getBuildingId() == null);
              } else {
                assertEquals(npc.getBuilding().getId(), npc.getScene().getBuildingId());
              }
            });
    long npcCount = npcRepository.count();
    long roleCount = roleRepository.count();
    long spawnCount = spawnPointRepository.count();
    long knowledgeCount = knowledgeRepository.count();
    long jobAssignmentCount = jobAssignmentRepository.count();
    npcBootstrapService.seedConfiguredNpcs();
    assertEquals(npcCount, npcRepository.count());
    assertEquals(roleCount, roleRepository.count());
    assertEquals(spawnCount, spawnPointRepository.count());
    assertEquals(knowledgeCount, knowledgeRepository.count());
    assertEquals(jobAssignmentCount, jobAssignmentRepository.count());

    var world = worldRepository.findByCode("maple-city").orElseThrow();
    var scene = sceneRepository.findByCode("maple-street").orElseThrow();
    String first =
        mvc.perform(
                get("/worlds/{worldId}/scenes/{sceneId}/npcs", world.getId(), scene.getId())
                    .with(jwt().authorities(new SimpleGrantedAuthority("WORLD_ENTER"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.length()").value(12))
            .andReturn()
            .getResponse()
            .getContentAsString();
    String second =
        mvc.perform(
                get("/worlds/{worldId}/scenes/{sceneId}/npcs", world.getId(), scene.getId())
                    .with(jwt().authorities(new SimpleGrantedAuthority("WORLD_ENTER"))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.length()").value(12))
            .andReturn()
            .getResponse()
            .getContentAsString();
    JsonNode firstData = objectMapper.readTree(first).get("data");
    JsonNode secondData = objectMapper.readTree(second).get("data");
    assertEquals(firstData, secondData);
    mvc.perform(
            get("/worlds/{worldId}/scenes/code/{sceneCode}/npcs", world.getId(), "maple-street")
                .with(jwt().authorities(new SimpleGrantedAuthority("WORLD_ENTER"))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.length()").value(12));
  }
}
