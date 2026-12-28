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
    assertEquals(51, roleRepository.count());
    assertEquals(80, npcRepository.count());
    assertEquals(
        80,
        spawnPointRepository.findAll().stream()
            .filter(spawn -> spawn.getSpawnType() == SpawnType.NPC_SPAWN)
            .count());

    long npcCount = npcRepository.count();
    long roleCount = roleRepository.count();
    long spawnCount = spawnPointRepository.count();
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

    npcBootstrapService.seedConfiguredNpcs();

    assertEquals(npcCount, npcRepository.count());
    assertEquals(roleCount, roleRepository.count());
    assertEquals(spawnCount, spawnPointRepository.count());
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
