package com.lingolife.backend.multiplayer;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.lingolife.backend.checkpoint.repository.PlayerCheckpointRepository;
import com.lingolife.backend.multiplayer.checkpoint.AsyncCheckpointPersistenceService;
import com.lingolife.backend.multiplayer.checkpoint.AsyncCheckpointPersistenceService.CheckpointWriteTask;
import com.lingolife.backend.multiplayer.domain.PlayerInputCommand;
import com.lingolife.backend.multiplayer.dto.response.WorldEnterResponse;
import com.lingolife.backend.multiplayer.service.WorldEntryService;
import com.lingolife.backend.multiplayer.ws.GameLoop;
import com.lingolife.backend.multiplayer.ws.PlayerSessionManager;
import com.lingolife.backend.multiplayer.ws.WsTicketService.TicketPayload;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.player.dto.request.UpdatePlayerSettingsRequest;
import com.lingolife.backend.player.repository.PlayerSettingsRepository;
import com.lingolife.backend.player.service.PlayerSettingsService;
import com.lingolife.backend.profile.repository.PlayerProfileRepository;
import com.lingolife.backend.provisioning.dto.response.PlayerBootstrapResponse;
import com.lingolife.backend.provisioning.service.PlayerProvisioningService;
import com.lingolife.backend.role.config.RbacBootstrapRunner;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.world.repository.SceneRepository;
import com.lingolife.backend.world.repository.WorldRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(
    properties = {
      "spring.datasource.url=jdbc:h2:mem:lingolife_test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
      "spring.datasource.username=sa",
      "spring.datasource.password=",
      "spring.datasource.driver-class-name=org.h2.Driver",
      "spring.jpa.hibernate.ddl-auto=create-drop",
      "spring.sql.init.mode=never",
      "app.bootstrap.enabled=true"
    })
class MultiplayerProvisioningAndPersistenceIntegrationTest {

  @MockitoBean private CognitoIdentityProviderClient cognitoClient;

  @MockitoBean private JwtDecoder jwtDecoder;

  @Autowired private PlayerProvisioningService provisioningService;

  @Autowired private PlayerSettingsService settingsService;

  @Autowired private WorldEntryService worldEntryService;

  @Autowired private AsyncCheckpointPersistenceService checkpointPersistence;

  @Autowired private GameLoop gameLoop;

  @Autowired private PlayerSessionManager sessionManager;

  @Autowired private UserRepository userRepository;

  @Autowired private PlayerProfileRepository profileRepository;

  @Autowired private PlayerSettingsRepository settingsRepository;

  @Autowired private PlayerCheckpointRepository checkpointRepository;

  @Autowired private WorldRepository worldRepository;

  @Autowired private SceneRepository sceneRepository;

  @Autowired private JsonMapper objectMapper;

  @Test
  void twoClientsReceiveTheSameNpcSnapshotOnlyInTheirScene() throws Exception {
    var world = worldRepository.findByCode("maple-city").orElseThrow();
    var outdoor = sceneRepository.findByCode("maple-street").orElseThrow();
    var cafe = sceneRepository.findByCode("cafe").orElseThrow();
    List<String> firstMessages = new CopyOnWriteArrayList<>();
    List<String> secondMessages = new CopyOnWriteArrayList<>();
    List<String> cafeMessages = new CopyOnWriteArrayList<>();
    long[] ids = {23001L, 23002L, 23003L};
    List<List<String>> captures = List.of(firstMessages, secondMessages, cafeMessages);
    try {
      for (int index = 0; index < ids.length; index++) {
        WebSocketSession session = mock(WebSocketSession.class);
        when(session.getId()).thenReturn("npc-test-" + index);
        when(session.isOpen()).thenReturn(true);
        List<String> capture = captures.get(index);
        doAnswer(
                invocation -> {
                  capture.add(((TextMessage) invocation.getArgument(0)).getPayload());
                  return null;
                })
            .when(session)
            .sendMessage(any(TextMessage.class));
        sessionManager.register(ids[index], session);
        var scene = index == 2 ? cafe : outdoor;
        gameLoop.enqueueJoin(
            new TicketPayload(
                ids[index],
                ids[index],
                "NpcViewer" + index,
                "EXPLORER_CLASSIC",
                "/assets/3d/resident.glb",
                world.getId(),
                scene.getId(),
                scene.getCode(),
                0,
                0,
                0,
                0,
                Instant.now().plusSeconds(60)));
      }
      gameLoop.runSingleTickForTest();
      JsonNode first = firstNpcSnapshot(firstMessages);
      JsonNode second = firstNpcSnapshot(secondMessages);
      assertEquals(12, first.path("npcs").size());
      assertEquals(first.path("sceneId"), second.path("sceneId"));
      assertEquals(first.path("npcs"), second.path("npcs"));
      assertTrue(cafeMessages.stream().noneMatch(message -> message.contains("NPC_SNAPSHOT")));
    } finally {
      for (long id : ids) {
        gameLoop.enqueueLeave(id, false);
        sessionManager.closePlayerSession(id, CloseStatus.NORMAL);
      }
      gameLoop.runSingleTickForTest();
    }
  }

  private JsonNode firstNpcSnapshot(List<String> messages) throws Exception {
    for (String message : messages) {
      JsonNode root = objectMapper.readTree(message);
      if ("NPC_SNAPSHOT".equals(root.path("type").asText())) return root;
    }
    throw new AssertionError("NPC_SNAPSHOT was not received");
  }

  @Test
  void provisioningIsIdempotentAssignsPlayerRoleNotAdminAndCreatesAllRecords() {
    PlayerBootstrapResponse first =
        provisioningService.provisionOrLoad("sub-alpha", "alpha@example.com", "Alpha Learner");
    PlayerBootstrapResponse second =
        provisioningService.provisionOrLoad("sub-alpha", "alpha@example.com", "Alpha Learner");

    assertEquals(first.userId(), second.userId());
    assertEquals(first.profile().id(), second.profile().id());
    assertTrue(first.roles().contains(RbacBootstrapRunner.ROLE_PLAYER));
    assertFalse(first.roles().contains(RbacBootstrapRunner.ROLE_ADMIN));
    assertTrue(first.permissions().contains(PermissionCodes.WORLD_ENTER));
    assertNotNull(first.profile().avatar());
    assertEquals("/assets/3d/avatars/emma.glb", first.profile().avatar().modelUrl());
    assertEquals("/assets/avatars/emma.webp", first.profile().avatar().thumbnailUrl());
    assertNotNull(first.settings());
    assertEquals(100, first.settings().masterVolume());
    assertNotNull(first.checkpoint());
    assertEquals("maple-street", first.checkpoint().sceneCode());
    assertEquals(-4.356, first.checkpoint().positionX(), 1e-3);
    assertEquals(-3.65, first.checkpoint().positionZ(), 1e-3);
    assertTrue(profileRepository.existsByUserId(first.userId()));
    assertTrue(settingsRepository.findByPlayerId(first.profile().id()).isPresent());
    assertTrue(checkpointRepository.existsByPlayerId(first.profile().id()));
  }

  @Test
  void concurrentProvisioningDoesNotCreateDuplicates() throws Exception {
    String sub = "sub-concurrent-" + System.nanoTime();
    var pool = Executors.newFixedThreadPool(4);
    try {
      List<Callable<PlayerBootstrapResponse>> tasks = new ArrayList<>();
      for (int i = 0; i < 4; i++) {
        tasks.add(
            () -> provisioningService.provisionOrLoad(sub, sub + "@example.com", "ConcurrentUser"));
      }
      List<Future<PlayerBootstrapResponse>> futures = pool.invokeAll(tasks);
      Long expectedUserId = futures.getFirst().get().userId();
      Long expectedProfileId = futures.getFirst().get().profile().id();
      for (Future<PlayerBootstrapResponse> f : futures) {
        PlayerBootstrapResponse r = f.get();
        assertEquals(expectedUserId, r.userId());
        assertEquals(expectedProfileId, r.profile().id());
      }
      assertTrue(userRepository.existsByCognitoSub(sub));
    } finally {
      pool.shutdownNow();
    }
  }

  @Test
  void staleCheckpointWriteIsRejectedAfterNewerWriteAndSettingsPersist() {
    PlayerBootstrapResponse boot =
        provisioningService.provisionOrLoad("sub-beta", "beta@example.com", "Beta");
    Long playerId = boot.profile().id();
    Long sceneId = boot.checkpoint().sceneId();

    checkpointPersistence.resetSequenceForTest(playerId);
    assertTrue(
        checkpointPersistence.persistTask(
            new CheckpointWriteTask(playerId, sceneId, 10.0, 0.0, 12.0, 1.2, 5L)));
    // Older sequence (3 < 5) must be ignored
    assertFalse(
        checkpointPersistence.persistTask(
            new CheckpointWriteTask(playerId, sceneId, 1.0, 0.0, 2.0, 0.0, 3L)));

    var saved = checkpointRepository.findByPlayerId(playerId).orElseThrow();
    assertEquals(10.0, saved.getPositionX(), 1e-6);
    assertEquals(12.0, saved.getPositionZ(), 1e-6);

    Jwt betaJwt =
        Jwt.withTokenValue("tok-beta")
            .header("alg", "RS256")
            .subject("sub-beta")
            .claim("email", "beta@example.com")
            .build();
    SecurityContextHolder.getContext()
        .setAuthentication(new JwtAuthenticationToken(betaJwt, List.of()));
    try {
      var updatedSettings =
          settingsService.updateOwnSettings(
              new UpdatePlayerSettingsRequest(85, 50, 60, 90, 1.4, false, "vi-VN"));
      assertEquals(85, updatedSettings.masterVolume());
      assertEquals(1.4, updatedSettings.mouseSensitivity(), 1e-6);
      assertFalse(updatedSettings.subtitlesEnabled());
      assertEquals("vi-VN", updatedSettings.interfaceLanguage());
    } finally {
      SecurityContextHolder.clearContext();
    }
  }

  @Test
  void worldEnterValidatesPermissionAndSimulated20PlayerLoadTickStaysFast() {
    Jwt jwt =
        Jwt.withTokenValue("tok")
            .header("alg", "RS256")
            .subject("sub-load-host")
            .claim("email", "host@example.com")
            .claim("name", "Host")
            .build();
    SecurityContextHolder.getContext()
        .setAuthentication(new JwtAuthenticationToken(jwt, List.of()));
    WorldEnterResponse enter;
    try {
      enter = worldEntryService.enterWorld();
    } finally {
      SecurityContextHolder.clearContext();
    }
    assertNotNull(enter.wsTicket());
    assertEquals("/api/ws/world", enter.wsPath());
    assertEquals("maple-street", enter.sceneCode());

    // Simulate 20 concurrent players joining and moving across 40 ticks (2 seconds @ 20 TPS)
    long writesBefore = checkpointPersistence.getTotalWrites();
    List<Long> simIds = new ArrayList<>();
    for (int i = 0; i < 20; i++) {
      long pid = 9000L + i;
      simIds.add(pid);
      WebSocketSession mockSession = mock(WebSocketSession.class);
      when(mockSession.getId()).thenReturn("sim-" + i);
      when(mockSession.isOpen()).thenReturn(true);
      sessionManager.register(pid, mockSession);
      gameLoop.enqueueJoin(
          new TicketPayload(
              pid,
              pid,
              "SimPlayer" + i,
              "EXPLORER_CLASSIC",
              "/assets/3d/resident.glb",
              enter.worldId(),
              enter.sceneId(),
              enter.sceneCode(),
              -10.0 + (i % 5) * 8.0,
              0.0,
              -10.0 + (i / 5) * 8.0,
              0.0,
              Instant.now().plusSeconds(60)));
    }

    long startNanos = System.nanoTime();
    for (int tick = 1; tick <= 40; tick++) {
      for (int i = 0; i < simIds.size(); i++) {
        gameLoop.enqueueInput(
            simIds.get(i),
            new PlayerInputCommand(
                tick,
                Math.cos(tick * 0.1 + i),
                Math.sin(tick * 0.1),
                false,
                false,
                0.5,
                tick * 50L));
      }
      gameLoop.runSingleTickForTest();
    }
    double totalMs = (System.nanoTime() - startNanos) / 1_000_000.0;
    double avgTickMs = totalMs / 40.0;

    // 40 ticks of 20 players should take well under 50ms per tick (20 TPS budget) with zero
    // per-tick DB writes
    assertTrue(avgTickMs < 25.0, "Average tick duration too high: " + avgTickMs + " ms");
    assertEquals(writesBefore, checkpointPersistence.getTotalWrites());

    for (Long pid : simIds) {
      gameLoop.enqueueLeave(pid, false);
      sessionManager.closePlayerSession(pid, CloseStatus.NORMAL);
    }
    gameLoop.runSingleTickForTest();
  }
}
