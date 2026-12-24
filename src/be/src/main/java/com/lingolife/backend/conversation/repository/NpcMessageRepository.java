package com.lingolife.backend.conversation.repository;

import com.lingolife.backend.conversation.entity.NpcMessage;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NpcMessageRepository extends JpaRepository<NpcMessage, Long> {
  List<NpcMessage> findByConversationIdOrderBySequenceNumberAsc(UUID conversationId);

  List<NpcMessage> findTop12ByConversationIdOrderBySequenceNumberDesc(UUID conversationId);

  @Query(
      "SELECT COALESCE(MAX(m.sequenceNumber), 0) FROM NpcMessage m "
          + "WHERE m.conversation.id = :conversationId")
  int findMaxSequenceNumberByConversationId(@Param("conversationId") UUID conversationId);
}
