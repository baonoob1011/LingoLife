package com.lingolife.backend.conversation.service.impl;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.DomainException;
import com.lingolife.backend.conversation.config.LlmProperties;
import com.lingolife.backend.conversation.service.PlayerRateLimiter;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class InMemoryPlayerRateLimiter implements PlayerRateLimiter {
  private static final long WINDOW_SECONDS = 60L;
  private static final long MAX_TRACKED_PLAYERS = 10_000L;

  private final LlmProperties properties;
  private final Cache<UUID, Deque<Instant>> buckets =
      Caffeine.newBuilder()
          .maximumSize(MAX_TRACKED_PLAYERS)
          .expireAfterAccess(Duration.ofMinutes(2))
          .build();

  @Override
  public void checkAndConsume(UUID playerId) {
    int limit = properties.effectiveMaxRpm();
    Instant now = Instant.now();
    Instant cutoff = now.minusSeconds(WINDOW_SECONDS);
    Deque<Instant> timestamps = buckets.get(playerId, key -> new ArrayDeque<>());

    synchronized (timestamps) {
      while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(cutoff)) {
        timestamps.pollFirst();
      }
      if (timestamps.size() >= limit) {
        throw new DomainException(ErrorCode.AI_RATE_LIMIT_EXCEEDED);
      }
      timestamps.addLast(now);
    }
  }
}
