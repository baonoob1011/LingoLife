package com.lingolife.backend.learning.repository;

import com.lingolife.backend.learning.entity.NpcLearningObjective;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcLearningObjectiveRepository extends JpaRepository<NpcLearningObjective, Long> {
  List<NpcLearningObjective> findByScenarioIdOrderBySequenceNumberAsc(Long scenarioId);

  List<NpcLearningObjective> findByScenarioIdInOrderByScenarioIdAscSequenceNumberAsc(
      List<Long> scenarioIds);
}
