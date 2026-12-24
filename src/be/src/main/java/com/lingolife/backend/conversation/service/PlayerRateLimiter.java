package com.lingolife.backend.conversation.service;

import java.util.UUID;

/** Enforces per-player AI request rate limits to protect upstream quotas. */
public interface PlayerRateLimiter {
  void checkAndConsume(UUID playerId);
}
