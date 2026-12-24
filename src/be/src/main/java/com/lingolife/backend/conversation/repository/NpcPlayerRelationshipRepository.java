package com.lingolife.backend.conversation.repository;

import com.lingolife.backend.conversation.entity.NpcPlayerRelationship;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcPlayerRelationshipRepository
    extends JpaRepository<NpcPlayerRelationship, Long> {
  Optional<NpcPlayerRelationship> findByNpcIdAndPlayerId(Long npcId, UUID playerId);
}
