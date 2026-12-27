package com.lingolife.backend.player.repository;

import com.lingolife.backend.player.entity.PlayerSettings;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerSettingsRepository extends JpaRepository<PlayerSettings, Long> {

  Optional<PlayerSettings> findByPlayerId(Long playerId);
}
