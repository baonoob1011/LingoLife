package com.lingolife.backend.conversation.repository;

import com.lingolife.backend.conversation.entity.NpcMemory;
import com.lingolife.backend.conversation.enums.MemoryType;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NpcMemoryRepository extends JpaRepository<NpcMemory, Long> {
  @Query(
      "SELECT m FROM NpcMemory m WHERE m.relationship.id = :relationshipId "
          + "AND m.active = true AND (m.expiresAt IS NULL OR m.expiresAt > :now) "
          + "ORDER BY m.importance DESC, m.createdAt DESC")
  List<NpcMemory> findActiveMemories(
      @Param("relationshipId") Long relationshipId, @Param("now") Instant now, Pageable pageable);

  boolean existsByRelationshipIdAndMemoryTypeAndMemoryContentIgnoreCaseAndActiveTrue(
      Long relationshipId, MemoryType memoryType, String memoryContent);
}
