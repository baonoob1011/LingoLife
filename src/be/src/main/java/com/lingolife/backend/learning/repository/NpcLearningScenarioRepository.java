package com.lingolife.backend.learning.repository;

import com.lingolife.backend.learning.entity.NpcLearningScenario;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcLearningScenarioRepository extends JpaRepository<NpcLearningScenario, Long> {
  List<NpcLearningScenario> findByBuildingIdAndActiveTrueOrderByIdAsc(Long buildingId);

  List<NpcLearningScenario> findByRoleIdAndActiveTrueOrderByIdAsc(Long roleId);

  Optional<NpcLearningScenario> findByIdAndActiveTrue(Long id);

  Optional<NpcLearningScenario> findByScenarioCodeAndActiveTrue(String scenarioCode);
}
