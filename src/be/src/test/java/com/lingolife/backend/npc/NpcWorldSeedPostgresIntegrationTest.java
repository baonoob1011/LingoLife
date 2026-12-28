package com.lingolife.backend.npc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import com.lingolife.backend.npc.dto.response.NpcResponse;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.service.NpcBootstrapService;
import com.lingolife.backend.npc.service.NpcCatalogService;
import com.lingolife.backend.world.repository.SceneRepository;
import com.lingolife.backend.world.repository.WorldRepository;
import java.util.List;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;

/** Runs against a disposable PostgreSQL schema when lifelingo.v61.pg.url is supplied. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(
    properties = {
      "spring.jpa.hibernate.ddl-auto=validate",
      "spring.sql.init.mode=never",
      "app.bootstrap.enabled=true",
      "app.bootstrap.admin.enabled=false"
    })
@EnabledIfSystemProperty(named = "lifelingo.v61.pg.url", matches = "jdbc:postgresql:.*")
class NpcWorldSeedPostgresIntegrationTest {

  @Autowired private NpcBootstrapService npcBootstrapService;

  @Autowired private NpcCatalogService npcCatalogService;

  @Autowired private NpcRepository npcRepository;

  @Autowired private WorldRepository worldRepository;

  @Autowired private SceneRepository sceneRepository;

  @DynamicPropertySource
  static void configureDatabase(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", () -> System.getProperty("lifelingo.v61.pg.url"));
    registry.add(
        "spring.datasource.username",
        () -> System.getProperty("lifelingo.v61.pg.username", "postgres"));
    registry.add(
        "spring.datasource.password", () -> System.getProperty("lifelingo.v61.pg.password", ""));
  }

  @Test
  @Timeout(value = 60, unit = TimeUnit.SECONDS)
  void concurrentSeedIsIdempotentAndTwoReadersGetTheSameNpcDirectory() throws Exception {
    long npcCountBefore = npcRepository.count();
    var world = worldRepository.findByCode("maple-city").orElseThrow();
    var scene = sceneRepository.findByCode("maple-street").orElseThrow();
    assertNotNull(world.getId());
    assertNotNull(scene.getId());

    try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
      CyclicBarrier seedStart = new CyclicBarrier(2);
      Future<?> firstSeed =
          executor.submit(
              () -> {
                await(seedStart);
                npcBootstrapService.seedConfiguredNpcs();
              });
      Future<?> secondSeed =
          executor.submit(
              () -> {
                await(seedStart);
                npcBootstrapService.seedConfiguredNpcs();
              });
      firstSeed.get(30, TimeUnit.SECONDS);
      secondSeed.get(30, TimeUnit.SECONDS);

      Future<List<NpcResponse>> firstClient =
          executor.submit(
              () -> npcCatalogService.findActiveByWorldAndScene(world.getId(), scene.getId()));
      Future<List<NpcResponse>> secondClient =
          executor.submit(
              () -> npcCatalogService.findActiveByWorldAndScene(world.getId(), scene.getId()));
      List<NpcResponse> firstResult = firstClient.get(30, TimeUnit.SECONDS);
      List<NpcResponse> secondResult = secondClient.get(30, TimeUnit.SECONDS);
      assertEquals(firstResult, secondResult);
      assertEquals(12, firstResult.size());
    }

    assertEquals(npcCountBefore, npcRepository.count());
    assertEquals(80, npcCountBefore);
  }

  private static void await(CyclicBarrier barrier) {
    try {
      barrier.await(10, TimeUnit.SECONDS);
    } catch (Exception exception) {
      throw new IllegalStateException("Concurrent seed start barrier failed", exception);
    }
  }
}
