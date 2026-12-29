package com.lingolife.backend.npc.repository;

import com.lingolife.backend.npc.entity.NpcKnowledge;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcKnowledgeRepository extends JpaRepository<NpcKnowledge, Long> {

  boolean existsByBuildingIdAndTopicAndLanguage(Long buildingId, String topic, String language);

  boolean existsByRoleIdAndTopicAndLanguage(Long roleId, String topic, String language);

  Optional<NpcKnowledge> findByBuildingIdAndTopicAndLanguage(
      Long buildingId, String topic, String language);
}
