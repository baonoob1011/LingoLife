package com.lingolife.backend.auth.service;

import java.time.OffsetDateTime;
import java.util.Optional;

public interface SessionRotationService {
  Optional<Rotation> rotate(String credential);

  public record Rotation(Long sessionId, Long userId, String credential, OffsetDateTime expiresAt) {
    @Override
    public String toString() {
      return "Rotation[sessionId=" + sessionId + ", expiresAt=" + expiresAt + "]";
    }
  }
}
