package com.lingolife.backend.npc.repository;

import com.lingolife.backend.npc.entity.NpcEmployee;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcEmployeeRepository extends JpaRepository<NpcEmployee, Long> {
  @EntityGraph(attributePaths = "role")
  List<NpcEmployee> findByBuildingIdAndActiveTrueOrderByIdAsc(Long buildingId);

  @EntityGraph(attributePaths = "role")
  Optional<NpcEmployee> findByIdAndActiveTrue(Long id);

  @EntityGraph(attributePaths = "role")
  Optional<NpcEmployee> findByNpcCodeAndActiveTrue(String npcCode);
}
