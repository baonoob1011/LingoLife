package com.lingolife.backend.interior;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.lingolife.backend.interior.repository.ObjectInstanceRepository;
import com.lingolife.backend.interior.service.InteriorLayoutService;
import com.lingolife.backend.interior.service.InteriorSeedService;
import com.lingolife.backend.world.repository.SceneRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Opt-in test for a disposable loopback PostgreSQL database. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@EnabledIfSystemProperty(
    named = "lingolife.interior.pg.url",
    matches = "jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/lingolife_interior_test")
@TestPropertySource(
    properties = {
      "spring.jpa.hibernate.ddl-auto=update",
      "spring.sql.init.mode=always",
      "app.bootstrap.enabled=true",
      "app.bootstrap.admin.enabled=false",
      "app.interior.seed-enabled=true"
    })
class InteriorPostgresIntegrationTest {
  @DynamicPropertySource
  static void database(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", () -> System.getProperty("lingolife.interior.pg.url"));
    registry.add("spring.datasource.username", () -> "postgres");
    registry.add("spring.datasource.password", () -> "");
  }

  @Autowired private SceneRepository scenes;

  @Autowired private ObjectInstanceRepository instances;

  @Autowired private InteriorLayoutService layouts;

  @Autowired private InteriorSeedService seed;

  @Autowired private JdbcTemplate jdbc;

  @Autowired private PlatformTransactionManager transactions;

  @Test
  void seedAndConstraintsWorkOnPostgres() {
    var cafe = scenes.findByCode("cafe").orElseThrow().getId();
    var market = scenes.findByCode("market").orElseThrow().getId();
    var count = instances.count();
    seed.seed();
    assertEquals(count, instances.count());
    var cafeLayout = layouts.findLayout(cafe);
    var marketLayout = layouts.findLayout(market);
    assertEquals(24, cafeLayout.instances().size());
    assertEquals(14, marketLayout.instances().size());
    assertTrue(cafeLayout.instances().stream().anyMatch(i -> i.parentId() != null));
    var cafeObject = cafeLayout.instances().getFirst().id();
    var marketZone = marketLayout.zones().getFirst().id();
    var transaction = new TransactionTemplate(transactions);
    assertThrows(
        DataIntegrityViolationException.class,
        () ->
            transaction.executeWithoutResult(
                ignored ->
                    jdbc.update(
                        "update object_instances set scene_zone_id = ? where id = ?",
                        marketZone,
                        cafeObject)));
    var root =
        cafeLayout.instances().stream()
            .filter(i -> i.code().equals("CAFE-COUNTER"))
            .findFirst()
            .orElseThrow();
    var child =
        cafeLayout.instances().stream()
            .filter(i -> root.id().equals(i.parentId()))
            .findFirst()
            .orElseThrow();
    assertThrows(
        DataIntegrityViolationException.class,
        () ->
            transaction.executeWithoutResult(
                ignored ->
                    jdbc.update(
                        "update object_instances set parent_instance_id = ?, coordinate_space = 'LOCAL' where id = ?",
                        child.id(),
                        root.id())));
  }
}
