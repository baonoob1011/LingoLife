package com.lingolife.backend.conversation.repository;

import com.lingolife.backend.conversation.entity.NpcConversation;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcConversationRepository extends JpaRepository<NpcConversation, UUID> {
  Optional<NpcConversation> findByIdAndPlayerId(UUID id, UUID playerId);
}
