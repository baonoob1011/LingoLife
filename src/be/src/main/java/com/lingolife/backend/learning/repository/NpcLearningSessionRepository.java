package com.lingolife.backend.learning.repository;

import com.lingolife.backend.learning.entity.NpcLearningSession;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcLearningSessionRepository extends JpaRepository<NpcLearningSession, Long> {
  @EntityGraph(attributePaths = "scenario")
  Optional<NpcLearningSession> findByIdAndPlayerId(Long id, Long playerId);

  @EntityGraph(attributePaths = "scenario")
  Optional<NpcLearningSession> findByConversationIdAndPlayerId(Long conversationId, Long playerId);

  @EntityGraph(attributePaths = "scenario")
  List<NpcLearningSession> findTop25ByPlayerIdOrderByStartedAtDesc(Long playerId);
}
