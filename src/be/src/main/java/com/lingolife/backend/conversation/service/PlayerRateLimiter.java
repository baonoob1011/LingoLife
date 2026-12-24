package com.lingolife.backend.conversation.service;

/** Enforces per-player AI request rate limits to protect upstream quotas. */
public interface PlayerRateLimiter {
  void checkAndConsume(Long playerId);
}
