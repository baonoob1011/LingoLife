package com.lingolife.backend.npc.repository;

import com.lingolife.backend.npc.entity.NpcKnowledge;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface NpcKnowledgeRepository extends JpaRepository<NpcKnowledge, Long> {

  @Query(
      "select k from NpcKnowledge k left join fetch k.building left join fetch k.role"
          + " left join fetch k.npc order by k.priority desc, k.id asc")
  List<NpcKnowledge> findAllWithBindings();

  boolean existsByBuildingIdAndTopicAndLanguage(Long buildingId, String topic, String language);

  boolean existsByRoleIdAndTopicAndLanguage(Long roleId, String topic, String language);

  Optional<NpcKnowledge> findByBuildingIdAndTopicAndLanguage(
      Long buildingId, String topic, String language);

  List<NpcKnowledge> findByBuildingIdOrderByPriorityDesc(Long buildingId);

  List<NpcKnowledge> findByRoleIdOrderByPriorityDesc(Long roleId);
}
