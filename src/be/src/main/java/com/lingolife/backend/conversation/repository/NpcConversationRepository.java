package com.lingolife.backend.conversation.repository;

import com.lingolife.backend.conversation.entity.NpcConversation;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcConversationRepository extends JpaRepository<NpcConversation, Long> {
  Optional<NpcConversation> findByIdAndPlayerId(Long id, Long playerId);
}
