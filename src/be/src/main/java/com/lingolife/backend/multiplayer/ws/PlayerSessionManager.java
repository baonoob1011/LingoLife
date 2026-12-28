package com.lingolife.backend.multiplayer.ws;

import com.lingolife.backend.multiplayer.config.MultiplayerProperties;
import java.io.IOException;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/**
 * Thread-safe registry of active WebSocket sessions with single-session-per-player enforcement and
 * per-session message rate limiting.
 */
@Component
@RequiredArgsConstructor
public class PlayerSessionManager {

  private static final Logger LOG = LoggerFactory.getLogger(PlayerSessionManager.class);

  private static final CloseStatus SUPERSEDED_STATUS =
      new CloseStatus(4001, "Superseded by newer session");

  private final JsonMapper objectMapper;

  private final MultiplayerProperties properties;

  private final Map<Long, WebSocketSession> sessionByPlayerId = new ConcurrentHashMap<>();

  private final Map<String, Long> playerIdBySessionId = new ConcurrentHashMap<>();

  private final Map<String, RateWindow> rateWindows = new ConcurrentHashMap<>();

  public Optional<WebSocketSession> register(Long playerId, WebSocketSession session) {
    WebSocketSession previous = sessionByPlayerId.put(playerId, session);
    playerIdBySessionId.put(session.getId(), playerId);
    rateWindows.put(session.getId(), new RateWindow(System.currentTimeMillis()));
    if (previous != null && !previous.getId().equals(session.getId())) {
      playerIdBySessionId.remove(previous.getId());
      rateWindows.remove(previous.getId());
      closeQuietly(previous, SUPERSEDED_STATUS);
      return Optional.of(previous);
    }
    return Optional.empty();
  }

  public boolean unregisterIfCurrent(Long playerId, String sessionId) {
    playerIdBySessionId.remove(sessionId);
    rateWindows.remove(sessionId);
    WebSocketSession current = sessionByPlayerId.get(playerId);
    if (current != null && current.getId().equals(sessionId)) {
      return sessionByPlayerId.remove(playerId, current);
    }
    return false;
  }

  public Optional<Long> getPlayerId(String sessionId) {
    return Optional.ofNullable(playerIdBySessionId.get(sessionId));
  }

  public Optional<WebSocketSession> getSession(Long playerId) {
    return Optional.ofNullable(sessionByPlayerId.get(playerId));
  }

  public boolean allowMessage(String sessionId) {
    RateWindow window = rateWindows.get(sessionId);
    if (window == null) {
      return false;
    }
    long now = System.currentTimeMillis();
    long windowStart = window.windowStartMs.get();
    if (now - windowStart >= 1000L) {
      window.windowStartMs.set(now);
      window.count.set(1);
      return true;
    }
    int maxMessagesPerSecond = Math.max(10, properties.maxMessagesPerSecond());
    return window.count.incrementAndGet() <= maxMessagesPerSecond;
  }

  public void sendJson(Long playerId, Object payload) {
    WebSocketSession session = sessionByPlayerId.get(playerId);
    if (session != null && session.isOpen()) {
      sendJsonToSession(session, payload);
    }
  }

  public void sendJsonToSession(WebSocketSession session, Object payload) {
    if (session == null || !session.isOpen()) {
      return;
    }
    try {
      String json = objectMapper.writeValueAsString(payload);
      synchronized (session) {
        if (session.isOpen()) {
          session.sendMessage(new TextMessage(json));
        }
      }
    } catch (IOException | JacksonException | IllegalStateException ex) {
      LOG.debug("Failed to send WS message to session {}: {}", session.getId(), ex.getMessage());
    }
  }

  public void closePlayerSession(Long playerId, CloseStatus status) {
    WebSocketSession session = sessionByPlayerId.remove(playerId);
    if (session != null) {
      playerIdBySessionId.remove(session.getId());
      rateWindows.remove(session.getId());
      closeQuietly(session, status);
    }
  }

  private void closeQuietly(WebSocketSession session, CloseStatus status) {
    try {
      if (session.isOpen()) {
        session.close(status);
      }
    } catch (IOException ex) {
      LOG.debug("Failed to close WS session {}: {}", session.getId(), ex.getMessage());
    }
  }

  private static final class RateWindow {
    private final AtomicLong windowStartMs;

    private final AtomicInteger count = new AtomicInteger(0);

    private RateWindow(long startMs) {
      this.windowStartMs = new AtomicLong(startMs);
    }
  }
}
