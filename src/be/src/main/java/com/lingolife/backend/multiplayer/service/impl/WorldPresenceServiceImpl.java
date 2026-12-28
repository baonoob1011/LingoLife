package com.lingolife.backend.multiplayer.service.impl;

import com.lingolife.backend.multiplayer.service.WorldPresenceService;
import com.lingolife.backend.multiplayer.ws.GameLoop;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class WorldPresenceServiceImpl implements WorldPresenceService {
  private final GameLoop gameLoop;

  @Override
  public Optional<Long> findWorldIdForUser(Long userId) {
    return gameLoop.findWorldIdForUser(userId);
  }
}
