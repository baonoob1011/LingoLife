package com.lingolife.backend.multiplayer.service;

import java.util.Optional;

public interface WorldPresenceService {
  Optional<Long> findWorldIdForUser(Long userId);
}
