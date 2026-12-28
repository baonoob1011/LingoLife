package com.lingolife.backend.multiplayer.ws;

import com.lingolife.backend.multiplayer.config.MultiplayerProperties;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Issues and atomically consumes short-lived single-use WebSocket tickets so browser-native
 * WebSocket clients never place long-lived JWT access tokens in query strings.
 */
@Component
@RequiredArgsConstructor
public class WsTicketService {

  private final MultiplayerProperties properties;

  private final SecureRandom secureRandom = new SecureRandom();

  private final Map<String, TicketPayload> tickets = new ConcurrentHashMap<>();

  public String issueTicket(
      Long userId,
      Long playerId,
      String characterName,
      String avatarCode,
      String avatarModelUrl,
      Long worldId,
      Long sceneId,
      String sceneCode,
      double spawnX,
      double spawnY,
      double spawnZ,
      double rotationY) {
    purgeExpired();
    byte[] bytes = new byte[32];
    secureRandom.nextBytes(bytes);
    String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    long ttlSeconds = Math.max(5L, properties.wsTicketTtlSeconds());
    Instant expiresAt = Instant.now().plusSeconds(ttlSeconds);
    tickets.put(
        token,
        new TicketPayload(
            userId,
            playerId,
            characterName,
            avatarCode,
            avatarModelUrl,
            worldId,
            sceneId,
            sceneCode,
            spawnX,
            spawnY,
            spawnZ,
            rotationY,
            expiresAt));
    return token;
  }

  public Optional<TicketPayload> consumeTicket(String token) {
    if (token == null || token.isBlank()) {
      return Optional.empty();
    }
    TicketPayload payload = tickets.remove(token);
    if (payload == null || Instant.now().isAfter(payload.expiresAt())) {
      return Optional.empty();
    }
    return Optional.of(payload);
  }

  private void purgeExpired() {
    Instant now = Instant.now();
    tickets.entrySet().removeIf(entry -> now.isAfter(entry.getValue().expiresAt()));
  }

  public record TicketPayload(
      Long userId,
      Long playerId,
      String characterName,
      String avatarCode,
      String avatarModelUrl,
      Long worldId,
      Long sceneId,
      String sceneCode,
      double spawnX,
      double spawnY,
      double spawnZ,
      double rotationY,
      Instant expiresAt) {}
}
