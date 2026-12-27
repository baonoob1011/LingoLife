package com.lingolife.backend.checkpoint.repository;

import com.lingolife.backend.checkpoint.entity.PlayerCheckpoint;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerCheckpointRepository extends JpaRepository<PlayerCheckpoint, Long> {

  Optional<PlayerCheckpoint> findByPlayerId(Long playerId);

  boolean existsByPlayerId(Long playerId);
}
