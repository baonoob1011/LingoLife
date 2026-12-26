package com.lingolife.backend.player.repository;

import com.lingolife.backend.player.entity.PlayerSettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PlayerSettingsRepository
        extends JpaRepository<PlayerSettings, Long> {

    Optional<PlayerSettings> findByPlayerId(Long playerId);
}