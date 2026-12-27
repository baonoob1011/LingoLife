package com.lingolife.backend.npc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
class NpcPostgresWorldSeedIntegrationTest {

  @MockitoBean private CognitoIdentityProviderClient cognitoClient;
  @MockitoBean private JwtDecoder jwtDecoder;

  @Autowired private NpcBootstrapService npcBootstrapService;
  @Autowired private NpcRepository npcRepository;
  @Autowired private NpcRoleRepository roleRepository;
  @Autowired private SpawnPointRepository spawnPointRepository;
  @Autowired private SceneRepository sceneRepository;
  @Autowired private BuildingRepository buildingRepository;
  @Autowired private WorldRepository worldRepository;
  @Autowired private ObjectMapper objectMapper;
  @Autowired private MockMvc mvc;

  @Test
  @Transactional
  void postgresSeedIsIdempotentAndReturnsSameSceneDirectoryToTwoRequests() throws Exception {
    assertEquals(35, buildingRepository.count());
    assertEquals(36, sceneRepository.count());
    assertEquals(51, roleRepository.count());
    assertEquals(80, npcRepository.count());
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
    npcBootstrapService.seedConfiguredNpcs();
    assertEquals(npcCount, npcRepository.count());
    assertEquals(roleCount, roleRepository.count());
    assertEquals(spawnCount, spawnPointRepository.count());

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
