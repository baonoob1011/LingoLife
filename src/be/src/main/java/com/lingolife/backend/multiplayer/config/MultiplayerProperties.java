package com.lingolife.backend.multiplayer.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "multiplayer")
public record MultiplayerProperties(
    int simulationTps,
    int snapshotHz,
    double cellSizeMeters,
    double aoiEnterRadiusMeters,
    double aoiExitRadiusMeters,
    double aoiVerticalLimitMeters,
    long checkpointFlushIntervalMs,
    long heartbeatTimeoutMs,
    long wsTicketTtlSeconds,
    int maxPayloadBytes,
    int maxMessagesPerSecond,
    int maxInputQueueSize,
    double walkSpeedMps,
    double sprintSpeedMps,
    double jumpVelocityMps,
    double gravityMps2,
    List<String> allowedOrigins) {

  public static MultiplayerProperties defaults() {
    return new MultiplayerProperties(
        20,
        12,
        32.0,
        60.0,
        75.0,
        12.0,
        30_000L,
        20_000L,
        30L,
        4096,
        45,
        32,
        3.6,
        7.2,
        3.65,
        9.81,
        List.of("http://localhost:5173", "http://127.0.0.1:5173"));
  }

  public List<String> resolvedAllowedOrigins() {
    if (allowedOrigins == null || allowedOrigins.isEmpty()) {
      return List.of("http://localhost:5173", "http://127.0.0.1:5173");
    }
    return allowedOrigins;
  }
}
