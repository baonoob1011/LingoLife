package com.lingolife.backend.interior;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lingolife.backend.admin.dto.request.InteriorObjectRequest;
import com.lingolife.backend.admin.service.AdminInteriorService;
import com.lingolife.backend.asset.entity.Asset;
import com.lingolife.backend.asset.entity.AssetCategory;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.interior.entity.ObjectCategory;
import com.lingolife.backend.interior.entity.ObjectDefinition;
import com.lingolife.backend.interior.repository.ObjectInstanceRepository;
import com.lingolife.backend.interior.repository.SceneZoneRepository;
import com.lingolife.backend.interior.service.InteriorCollisionService;
import com.lingolife.backend.interior.service.InteriorLayoutService;
import com.lingolife.backend.interior.service.InteriorSeedService;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.world.repository.SceneRepository;
import jakarta.persistence.EntityManager;
import java.util.Map;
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
      "spring.datasource.url=jdbc:h2:mem:interior_layout;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
      "spring.datasource.username=sa",
      "spring.datasource.password=",
      "spring.datasource.driver-class-name=org.h2.Driver",
      "spring.jpa.hibernate.ddl-auto=create-drop",
      "spring.sql.init.mode=never",
      "app.bootstrap.enabled=true",
      "app.bootstrap.admin.enabled=false",
      "app.interior.seed-enabled=true"
    })
class InteriorLayoutIntegrationTest {
  @MockitoBean private CognitoIdentityProviderClient cognito;

  @MockitoBean private JwtDecoder decoder;

  @Autowired private SceneRepository scenes;

  @Autowired private SceneZoneRepository zones;

  @Autowired private ObjectInstanceRepository instances;

  @Autowired private InteriorLayoutService layouts;

  @Autowired private InteriorCollisionService collisions;

  @Autowired private InteriorSeedService seed;

  @Autowired private AdminInteriorService admin;

  @Autowired private MockMvc mvc;

  @Autowired private EntityManager entityManager;

  @Test
  @Transactional
  void seedIsRepeatableAndReadIsSceneScoped() throws Exception {
    var cafe = scenes.findByCode("cafe").orElseThrow().getId();
    var market = scenes.findByCode("market").orElseThrow().getId();
    var before = instances.count();
    seed.seed();
    assertEquals(before, instances.count());
    assertEquals(24, layouts.findLayout(cafe).instances().size());
    assertEquals(14, layouts.findLayout(market).instances().size());
    assertTrue(collisions.forScene(cafe).stream().anyMatch(c -> c.blocks(0, -8, 0.29)));
    assertTrue(collisions.forScene(market).stream().anyMatch(c -> c.blocks(-4.55, -2.9, 0.29)));
    mvc.perform(get("/scenes/" + cafe + "/interior")).andExpect(status().isUnauthorized());
    mvc.perform(
            get("/scenes/" + cafe + "/interior")
                .with(jwt().authorities(new SimpleGrantedAuthority(PermissionCodes.WORLD_ENTER))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.instances.length()").value(24));
    mvc.perform(
            get("/scenes/" + cafe + "/interior")
                .with(
                    jwt()
                        .authorities(
                            new SimpleGrantedAuthority(PermissionCodes.ADMIN_CONTENT_MANAGE))))
        .andExpect(status().isForbidden());
    mvc.perform(
            get("/admin/interior/definitions")
                .with(jwt().authorities(new SimpleGrantedAuthority(PermissionCodes.WORLD_ENTER))))
        .andExpect(status().isForbidden());
    mvc.perform(
            get("/admin/interior/definitions")
                .with(
                    jwt()
                        .authorities(
                            new SimpleGrantedAuthority(PermissionCodes.ADMIN_CONTENT_MANAGE))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.length()").isNotEmpty());
  }

  @Test
  @Transactional
  void editsCheckVersionAndRejectCrossSceneZones() {
    var cafe = scenes.findByCode("cafe").orElseThrow().getId();
    var market = scenes.findByCode("market").orElseThrow().getId();
    var layout = layouts.findLayout(cafe);
    var item = layout.instances().getFirst();
    var foreignZone = zones.findBySceneIdOrderByCodeAsc(market).getFirst().getId();
    var request =
        new InteriorObjectRequest(
            item.code(),
            item.name(),
            item.definitionId(),
            foreignZone,
            null,
            "SCENE",
            "ACTIVE",
            item.posX(),
            item.posY(),
            item.posZ(),
            item.rotX(),
            item.rotY(),
            item.rotZ(),
            item.scaleX(),
            item.scaleY(),
            item.scaleZ(),
            item.version(),
            Map.of());
    assertThrows(AppException.class, () -> admin.update(cafe, item.id(), request));
    assertThrows(AppException.class, () -> admin.deactivate(cafe, item.id(), -1L));
    assertThrows(AppException.class, () -> admin.deactivate(market, item.id(), item.version()));
  }

  @Test
  @Transactional
  void adminCanCreateMoveAndDeactivateAnObject() {
    var cafe = scenes.findByCode("cafe").orElseThrow().getId();
    var layout = layouts.findLayout(cafe);
    var source =
        layout.instances().stream()
            .filter(i -> i.coordinateSpace().equals("SCENE"))
            .findFirst()
            .orElseThrow();
    var create =
        new InteriorObjectRequest(
            "TEST-INTERIOR-OBJECT",
            "Test table",
            source.definitionId(),
            source.zoneId(),
            null,
            "SCENE",
            "ACTIVE",
            1.0,
            0.0,
            -2.0,
            0.0,
            0.0,
            0.0,
            1.0,
            1.0,
            1.0,
            null,
            Map.of());
    var saved = admin.create(cafe, create);
    var move =
        new InteriorObjectRequest(
            saved.code(),
            saved.name(),
            saved.definitionId(),
            saved.zoneId(),
            null,
            "SCENE",
            "ACTIVE",
            2.0,
            0.0,
            -3.0,
            0.0,
            1.0,
            0.0,
            1.0,
            1.0,
            1.0,
            saved.version(),
            Map.of());
    var moved = admin.update(cafe, saved.id(), move);
    assertEquals(2.0, moved.posX());
    assertTrue(moved.version() > saved.version());
    admin.deactivate(cafe, moved.id(), moved.version());
    assertEquals(layout.instances().size(), layouts.findLayout(cafe).instances().size());
  }

  @Test
  @Transactional
  void registeredAssetIsReturnedWithItsDefinition() {
    var category = AssetCategory.builder().code("TEST-ASSETS").name("Test assets").build();
    entityManager.persist(category);
    var asset =
        Asset.builder()
            .code("TEST-GLB")
            .name("Test model")
            .category(category)
            .assetType("GLB")
            .uri("/assets/models/test.glb")
            .status("ACTIVE")
            .pivotConvention("BOTTOM_CENTER")
            .defaultScaleX(1)
            .defaultScaleY(1)
            .defaultScaleZ(1)
            .build();
    entityManager.persist(asset);
    var objectCategory = ObjectCategory.builder().code("TEST-OBJECTS").name("Test objects").build();
    entityManager.persist(objectCategory);
    var definition =
        ObjectDefinition.builder()
            .code("TEST-MODEL")
            .name("Test model")
            .category(objectCategory)
            .asset(asset)
            .status("ACTIVE")
            .schemaVersion(1)
            .build();
    entityManager.persist(definition);
    entityManager.flush();
    var cafeScene = scenes.findByCode("cafe").orElseThrow();
    cafeScene.setShellAsset(asset);
    entityManager.flush();
    var cafe = cafeScene.getId();
    admin.create(
        cafe,
        new InteriorObjectRequest(
            "TEST-MODEL-INSTANCE",
            "Test model",
            definition.getId(),
            null,
            null,
            "SCENE",
            "ACTIVE",
            1.0,
            0.0,
            -2.0,
            0.0,
            0.0,
            0.0,
            1.0,
            1.0,
            1.0,
            null,
            Map.of()));
    var result =
        layouts.findLayout(cafe).definitions().stream()
            .filter(d -> d.id().equals(definition.getId()))
            .findFirst()
            .orElseThrow();
    assertEquals("/assets/models/test.glb", result.assetUri());
    assertEquals("GLB", result.assetType());
    assertEquals("/assets/models/test.glb", layouts.findLayout(cafe).scene().shellAssetUri());
  }
}
