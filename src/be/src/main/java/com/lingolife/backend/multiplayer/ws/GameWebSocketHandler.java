package com.lingolife.backend.multiplayer.ws;

import com.lingolife.backend.multiplayer.config.MultiplayerProperties;
import com.lingolife.backend.multiplayer.domain.PlayerInputCommand;
import com.lingolife.backend.multiplayer.ws.WsTicketService.TicketPayload;
import com.lingolife.backend.world.domain.VehicleMotion;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Component
@RequiredArgsConstructor
public class GameWebSocketHandler extends TextWebSocketHandler {

  private static final Logger LOG = LoggerFactory.getLogger(GameWebSocketHandler.class);

  private final JsonMapper objectMapper;

  private final MultiplayerProperties properties;

  private final PlayerSessionManager sessionManager;

  private final GameLoop gameLoop;

  @Override
  public void afterConnectionEstablished(WebSocketSession session) {
    Object attr = session.getAttributes().get(WorldHandshakeInterceptor.ATTR_TICKET_PAYLOAD);
    if (!(attr instanceof TicketPayload ticket)) {
      closeUnauthorized(session);
      return;
    }
    sessionManager.register(ticket.playerId(), session);
    gameLoop.enqueueJoin(ticket);
  }

  @Override
  protected void handleTextMessage(WebSocketSession session, TextMessage message) {
    String payloadText = message.getPayload();
    if (payloadText.getBytes(StandardCharsets.UTF_8).length > properties.maxPayloadBytes()) {
      sendError(session, "PAYLOAD_TOO_LARGE", "Message exceeds maximum allowed size");
      return;
    }
    if (!sessionManager.allowMessage(session.getId())) {
      sendError(session, "RATE_LIMITED", "Too many messages per second");
      return;
    }
    Long playerId = sessionManager.getPlayerId(session.getId()).orElse(null);
    if (playerId == null) {
      closeUnauthorized(session);
      return;
    }

    try {
      JsonNode root = objectMapper.readTree(payloadText);
      String type = root.path("type").asText("");
      switch (type) {
        case "PLAYER_INPUT" -> handlePlayerInput(playerId, root);
        case "SCENE_TRANSITION_REQUEST" ->
            gameLoop.enqueueSceneTransition(playerId, root.path("targetSceneCode").asText(""));
        case "WORLD_TIME_SET" -> handleWorldTimeSet(playerId, root);
        case "VEHICLE_STATE" -> handleVehicleState(playerId, root);
        case "PING" -> gameLoop.handlePing(playerId, root.path("clientTime").asLong(0L));
        case "WORLD_LEAVE" -> {
          gameLoop.enqueueLeave(playerId, true);
          sessionManager.closePlayerSession(playerId, CloseStatus.NORMAL);
        }
        case "WORLD_JOIN" -> {
          Object attr = session.getAttributes().get(WorldHandshakeInterceptor.ATTR_TICKET_PAYLOAD);
          if (attr instanceof TicketPayload ticket) {
            gameLoop.enqueueJoin(ticket);
          }
        }
        default -> sendError(session, "UNKNOWN_MESSAGE_TYPE", "Unsupported message type");
      }
    } catch (Exception ex) {
      LOG.debug("Malformed WS message from player {}: {}", playerId, ex.getMessage());
      sendError(session, "MALFORMED_MESSAGE", "Invalid JSON payload");
    }
  }

  @Override
  public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
    sessionManager
        .getPlayerId(session.getId())
        .ifPresent(
            playerId -> {
              boolean wasCurrent = sessionManager.unregisterIfCurrent(playerId, session.getId());
              if (wasCurrent) {
                gameLoop.enqueueLeave(playerId, true);
              }
            });
  }

  private void handleWorldTimeSet(Long playerId, JsonNode root) {
    double phase = root.path("phase").asDouble(Double.NaN);
    if (!Double.isFinite(phase)) {
      return;
    }
    gameLoop.enqueueWorldTimeSet(playerId, phase);
  }

  private void handleVehicleState(Long playerId, JsonNode root) {
    JsonNode arr = root.path("vehicles");
    if (!arr.isArray() || arr.isEmpty()) {
      return;
    }
    List<VehicleMotion> list = new ArrayList<>(arr.size());
    for (JsonNode item : arr) {
      int index = item.path("index").asInt(-1);
      double x = item.path("x").asDouble(Double.NaN);
      double z = item.path("z").asDouble(Double.NaN);
      double yaw = item.path("yaw").asDouble(Double.NaN);
      if (index < 0 || !Double.isFinite(x) || !Double.isFinite(z) || !Double.isFinite(yaw)) {
        continue;
      }
      list.add(
          new VehicleMotion(
              index,
              item.path("code").asText(""),
              item.path("kind").asText(""),
              x,
              z,
              yaw,
              item.path("speed").asDouble(0.0),
              item.path("brake").asBoolean(false),
              item.path("turn").asDouble(0.0),
              item.path("station").asBoolean(false),
              item.path("doorOpen").asDouble(0.0)));
    }
    if (!list.isEmpty()) {
      gameLoop.enqueueVehicleState(playerId, list);
    }
  }

  private void handlePlayerInput(Long playerId, JsonNode root) {
    long seq = root.path("seq").asLong(-1L);
    double moveX = root.path("moveX").asDouble(Double.NaN);
    double moveZ = root.path("moveZ").asDouble(Double.NaN);
    boolean sprint = root.path("sprint").asBoolean(false);
    boolean jump = root.path("jump").asBoolean(false);
    double rotY = root.path("rotY").asDouble(Double.NaN);
    long clientTime = root.path("clientTime").asLong(0L);
    Double posX = parseOptionalFinite(root, "posX");
    Double posY = parseOptionalFinite(root, "posY");
    Double posZ = parseOptionalFinite(root, "posZ");

    if (seq < 0 || !Double.isFinite(moveX) || !Double.isFinite(moveZ) || !Double.isFinite(rotY)) {
      return;
    }
    gameLoop.enqueueInput(
        playerId,
        new PlayerInputCommand(
            seq, moveX, moveZ, sprint, jump, rotY, clientTime, posX, posY, posZ));
  }

  private static Double parseOptionalFinite(JsonNode root, String field) {
    JsonNode node = root.get(field);
    if (node == null || !node.isNumber()) {
      return null;
    }
    double val = node.asDouble(Double.NaN);
    return Double.isFinite(val) ? val : null;
  }

  private void sendError(WebSocketSession session, String code, String message) {
    Map<String, Object> err = new LinkedHashMap<>();
    err.put("v", 1);
    err.put("type", "ERROR");
    err.put("code", code);
    err.put("message", message);
    sessionManager.sendJsonToSession(session, err);
  }

  private void closeUnauthorized(WebSocketSession session) {
    try {
      if (session.isOpen()) {
        session.close(CloseStatus.POLICY_VIOLATION);
      }
    } catch (Exception ex) {
      LOG.debug("Failed to close unauthorized WS session {}: {}", session.getId(), ex.getMessage());
    }
  }
}
