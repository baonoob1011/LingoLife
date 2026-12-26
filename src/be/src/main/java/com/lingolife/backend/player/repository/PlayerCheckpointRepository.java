package com.lingolife.backend.player.repository;

import com.lingolife.backend.player.entity.PlayerCheckpoint;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PlayerCheckpointRepository
        extends JpaRepository<PlayerCheckpoint, Long> {

    Optional<PlayerCheckpoint> findByPlayerId(Long playerId);

    boolean existsByPlayerId(Long playerId);
}