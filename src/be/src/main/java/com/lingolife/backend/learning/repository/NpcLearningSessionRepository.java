package com.lingolife.backend.learning.repository;

import com.lingolife.backend.learning.entity.NpcLearningSession;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcLearningSessionRepository extends JpaRepository<NpcLearningSession, UUID> {
  @EntityGraph(attributePaths = "scenario")
  Optional<NpcLearningSession> findByIdAndPlayerId(UUID id, UUID playerId);

  @EntityGraph(attributePaths = "scenario")
  Optional<NpcLearningSession> findByConversationIdAndPlayerId(UUID conversationId, UUID playerId);

  @EntityGraph(attributePaths = "scenario")
  List<NpcLearningSession> findTop25ByPlayerIdOrderByStartedAtDesc(UUID playerId);
}
