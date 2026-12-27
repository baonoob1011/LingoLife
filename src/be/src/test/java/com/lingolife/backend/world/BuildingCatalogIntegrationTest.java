package com.lingolife.backend.world;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.world.domain.BuildingCatalogSeed;
import com.lingolife.backend.world.entity.Building;
import com.lingolife.backend.world.repository.BuildingEntranceRepository;
import com.lingolife.backend.world.repository.BuildingRepository;
import com.lingolife.backend.world.repository.BuildingTypeRepository;
import com.lingolife.backend.world.repository.SceneRepository;
import com.lingolife.backend.world.repository.WorldRepository;
import com.lingolife.backend.world.repository.WorldZoneRepository;
import com.lingolife.backend.world.service.BuildingCatalogService;
import com.lingolife.backend.world.service.BuildingImportService;
import java.io.IOException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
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
      "spring.datasource.url=jdbc:h2:mem:lingolife_buildings_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
      "spring.datasource.username=sa",
      "spring.datasource.password=",
      "spring.datasource.driver-class-name=org.h2.Driver",
      "spring.jpa.hibernate.ddl-auto=create-drop",
      "spring.sql.init.mode=never",
      "app.bootstrap.enabled=true",
      "app.bootstrap.admin.enabled=false"
    })
class BuildingCatalogIntegrationTest {
  @MockitoBean private CognitoIdentityProviderClient cognitoClient;
  @MockitoBean private JwtDecoder jwtDecoder;

  @Autowired private WorldRepository worldRepository;
  @Autowired private WorldZoneRepository zoneRepository;
  @Autowired private BuildingRepository buildingRepository;
  @Autowired private BuildingTypeRepository buildingTypeRepository;
  @Autowired private BuildingEntranceRepository entranceRepository;
  @Autowired private SceneRepository sceneRepository;
  @Autowired private BuildingImportService importService;
  @Autowired private BuildingCatalogService catalogService;
  @Autowired private MockMvc mvc;
  @Autowired private ObjectMapper objectMapper;

  @Test
  @Transactional
  void importsSourceCatalogTwiceWithoutDuplicatesAndLinksInteriors() throws IOException {
    var world = worldRepository.findByCode("maple-city").orElseThrow();
    assertEquals(4, zoneRepository.count());
    assertEquals(35, buildingRepository.count());
    assertEquals(35, entranceRepository.count());
    assertEquals(32, buildingTypeRepository.count());

    importService.importCatalog(world);
    importService.importCatalog(world);
    assertEquals(4, zoneRepository.count());
    assertEquals(35, buildingRepository.count());
    assertEquals(35, entranceRepository.count());
    assertEquals(35, catalogService.findByWorld(world.getCode()).size());

    BuildingCatalogSeed source;
    try (var input = new ClassPathResource("db/buildings.json").getInputStream()) {
      source = objectMapper.readValue(input, BuildingCatalogSeed.class);
    }
    for (var expected : source.buildings()) {
      Building actual = buildingRepository.findByCode(expected.code()).orElseThrow();
      assertEquals(expected.zoneCode(), actual.getZone().getCode());
      assertEquals(expected.buildingTypeCode(), actual.getBuildingType().getCode());
      assertEquals(expected.posX(), actual.getPosX());
      assertEquals(expected.posY(), actual.getPosY());
      assertEquals(expected.posZ(), actual.getPosZ());
      assertEquals(expected.rotY(), actual.getRotY());
      assertEquals(expected.width(), actual.getWidth());
      assertEquals(expected.depth(), actual.getDepth());
      assertEquals(expected.facingSide(), actual.getFacingSide());
      assertEquals(expected.footprintRearZ(), actual.getFootprintRearZ());
      var entrance =
          entranceRepository
              .findByBuildingIdAndCode(actual.getId(), expected.entrance().code())
              .orElseThrow();
      assertEquals(expected.entrance().posX(), entrance.getPosX());
      assertEquals(expected.entrance().posZ(), entrance.getPosZ());
    }

    Building cafe = buildingRepository.findByCode("cafe").orElseThrow();
    assertEquals(world.getId(), cafe.getWorld().getId());
    assertEquals(world.getId(), cafe.getZone().getWorld().getId());
    assertEquals(cafe.getId(), sceneRepository.findByCode("cafe").orElseThrow().getBuildingId());
    assertNotNull(catalogService.findByCode("cafe").entrances().getFirst().targetSceneId());
    assertNotNull(catalogService.findByCode("cafe").entrances().getFirst().targetSceneCode());
    assertTrue(catalogService.findByCode("pet-shop").displayName().contains("Gioi Di Dong"));
  }

  @Test
  void endpointsReturnDtosAndRequireWorldPermission() throws Exception {
    mvc.perform(get("/worlds/maple-city/buildings")).andExpect(status().isUnauthorized());
    mvc.perform(
            get("/worlds/maple-city/buildings")
                .with(jwt().authorities(new SimpleGrantedAuthority("WORLD_ENTER"))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.length()").value(35));
    mvc.perform(
            get("/buildings/cafe")
                .with(jwt().authorities(new SimpleGrantedAuthority("WORLD_ENTER"))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.code").value("cafe"))
        .andExpect(jsonPath("$.data.entrances[0].code").value("main"));
    mvc.perform(
            get("/buildings/cafe/entrances")
                .with(jwt().authorities(new SimpleGrantedAuthority("WORLD_ENTER"))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data[0].targetSceneCode").value("cafe"))
        .andExpect(jsonPath("$.data[0].targetSceneId").isNumber());
  }
}
