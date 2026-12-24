package com.lingolife.backend.conversation.repository;

import com.lingolife.backend.conversation.entity.NpcKnowledge;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NpcKnowledgeRepository extends JpaRepository<NpcKnowledge, Long> {
  @Query(
      "SELECT k FROM NpcKnowledge k WHERE k.active = true "
          + "AND (k.npcId = :npcId OR k.roleId = :roleId OR k.buildingId = :buildingId) "
          + "ORDER BY k.priority DESC, k.id ASC")
  List<NpcKnowledge> findEffectiveKnowledge(
      @Param("npcId") Long npcId,
      @Param("roleId") Long roleId,
      @Param("buildingId") Long buildingId);
}
