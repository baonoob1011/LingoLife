package com.lingolife.backend.npc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.multiplayer.checkpoint.AsyncCheckpointPersistenceService;
import com.lingolife.backend.multiplayer.ws.GameLoop;
import com.lingolife.backend.multiplayer.ws.WsTicketService;
import com.lingolife.backend.world.repository.SceneRepository;
import com.lingolife.backend.world.repository.WorldRepository;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(
    properties = {
      "spring.datasource.url=jdbc:h2:mem:npc_ws_load;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
      "spring.datasource.username=sa",
      "spring.datasource.password=",
      "spring.datasource.driver-class-name=org.h2.Driver",
      "spring.jpa.hibernate.ddl-auto=create-drop",
      "spring.sql.init.mode=never",
      "app.bootstrap.enabled=true",
      "app.bootstrap.admin.enabled=false"
    })
class NpcWebSocketLoadIntegrationTest {
  private static final int CLIENT_COUNT = 20;

  @MockitoBean private CognitoIdentityProviderClient cognitoClient;
  @MockitoBean private JwtDecoder jwtDecoder;
  @LocalServerPort private int port;
  @Autowired private WsTicketService ticketService;
  @Autowired private WorldRepository worldRepository;
  @Autowired private SceneRepository sceneRepository;
  @Autowired private AsyncCheckpointPersistenceService checkpointPersistence;
  @Autowired private GameLoop gameLoop;
  @Autowired private ObjectMapper objectMapper;

  @Test
  @Timeout(value = 30, unit = TimeUnit.SECONDS)
  void twentyLocalWebSocketClientsObserveTheSameServerNpcTick() throws Exception {
    var world = worldRepository.findByCode("maple-city").orElseThrow();
    var scene = sceneRepository.findByCode("maple-street").orElseThrow();
    long writesBefore = checkpointPersistence.getTotalWrites();
    CountDownLatch initialSnapshots = new CountDownLatch(CLIENT_COUNT);
    AtomicReference<CountDownLatch> comparisonLatch = new AtomicReference<>();
    AtomicLong receivedBytes = new AtomicLong();
    List<Map<Long, JsonNode>> snapshots = new ArrayList<>();
    List<WebSocketSession> sessions = new ArrayList<>();
    StandardWebSocketClient client = new StandardWebSocketClient();
    long startNanos = System.nanoTime();
    try {
      for (int index = 0; index < CLIENT_COUNT; index++) {
        int clientIndex = index;
        Map<Long, JsonNode> observed = new ConcurrentHashMap<>();
        snapshots.add(observed);
        AtomicInteger compared = new AtomicInteger();
        String ticket =
            ticketService.issueTicket(
                40000L + index,
                40000L + index,
                "NpcLoadViewer" + index,
                "EXPLORER_CLASSIC",
                "/assets/3d/resident.glb",
                world.getId(),
                scene.getId(),
                scene.getCode(),
                0,
                0,
                0,
                0);
        String url = "ws://127.0.0.1:" + port + "/api/ws/world?ticket=" + ticket;
        WebSocketSession session =
            client
                .execute(
                    new TextWebSocketHandler() {
                      @Override
                      protected void handleTextMessage(
                          WebSocketSession session, TextMessage message) throws Exception {
                        receivedBytes.addAndGet(message.getPayloadLength());
                        JsonNode root = objectMapper.readTree(message.getPayload());
                        if (!"NPC_SNAPSHOT".equals(root.path("type").asText())) return;
                        observed.put(root.path("serverTick").asLong(), root.path("npcs"));
                        initialSnapshots.countDown();
                        CountDownLatch latch = comparisonLatch.get();
                        if (clientIndex < 2 && latch != null && compared.getAndIncrement() < 3)
                          latch.countDown();
                      }
                    },
                    url)
                .get(5, TimeUnit.SECONDS);
        sessions.add(session);
      }
      assertTrue(
          initialSnapshots.await(10, TimeUnit.SECONDS), "Not all clients received an NPC snapshot");
      long firstSnapshotMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startNanos);
      CountDownLatch aligned = new CountDownLatch(6);
      comparisonLatch.set(aligned);
      assertTrue(
          aligned.await(5, TimeUnit.SECONDS), "Two clients did not receive follow-up snapshots");
      Set<Long> commonTicks = new HashSet<>(snapshots.get(0).keySet());
      commonTicks.retainAll(snapshots.get(1).keySet());
      assertFalse(commonTicks.isEmpty(), "Two clients did not observe a common server tick");
      Long latestCommonTick = commonTicks.stream().max(Long::compare).orElseThrow();
      JsonNode first = snapshots.get(0).get(latestCommonTick);
      JsonNode second = snapshots.get(1).get(latestCommonTick);
      assertEquals(12, first.size());
      assertEquals(first, second);
      for (JsonNode npc : first) {
        assertEquals(scene.getId().longValue(), npc.path("sceneId").asLong());
        assertEquals(latestCommonTick.longValue(), npc.path("serverTick").asLong());
        assertTrue(npc.path("revision").asLong() > 0);
        assertEquals("WALKING", npc.path("movementState").asText());
      }
      assertEquals(writesBefore, checkpointPersistence.getTotalWrites());
      CountDownLatch reconnected = new CountDownLatch(1);
      AtomicReference<JsonNode> reconnectSnapshot = new AtomicReference<>();
      String reconnectTicket =
          ticketService.issueTicket(
              40000L,
              40000L,
              "NpcLoadViewer0",
              "EXPLORER_CLASSIC",
              "/assets/3d/resident.glb",
              world.getId(),
              scene.getId(),
              scene.getCode(),
              0,
              0,
              0,
              0);
      WebSocketSession replacement =
          client
              .execute(
                  new TextWebSocketHandler() {
                    @Override
                    protected void handleTextMessage(WebSocketSession session, TextMessage message)
                        throws Exception {
                      JsonNode root = objectMapper.readTree(message.getPayload());
                      if ("NPC_SNAPSHOT".equals(root.path("type").asText())) {
                        reconnectSnapshot.set(root.path("npcs"));
                        reconnected.countDown();
                      }
                    }
                  },
                  "ws://127.0.0.1:" + port + "/api/ws/world?ticket=" + reconnectTicket)
              .get(5, TimeUnit.SECONDS);
      sessions.add(replacement);
      assertTrue(
          reconnected.await(5, TimeUnit.SECONDS), "Reconnect did not receive an NPC snapshot");
      Set<Long> reconnectIds = new HashSet<>();
      for (JsonNode npc : reconnectSnapshot.get()) {
        assertTrue(reconnectIds.add(npc.path("id").asLong()), "Reconnect duplicated an NPC ID");
      }
      assertEquals(12, reconnectIds.size());
      assertEquals(CLIENT_COUNT, gameLoop.getOnlinePlayerCount());
      System.out.printf(
          "NPC_WS_LOAD clients=%d firstSnapshotsMs=%d bytesReceived=%d commonTick=%d tickDurationMs=%s%n",
          CLIENT_COUNT,
          firstSnapshotMs,
          receivedBytes.get(),
          latestCommonTick,
          gameLoop.buildMetrics().get("tickDurationMs"));
    } finally {
      for (WebSocketSession session : sessions) if (session.isOpen()) session.close();
    }
  }
}
