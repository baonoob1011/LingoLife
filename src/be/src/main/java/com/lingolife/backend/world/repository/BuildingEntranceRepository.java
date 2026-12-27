package com.lingolife.backend.world.repository;

import com.lingolife.backend.world.entity.BuildingEntrance;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BuildingEntranceRepository extends JpaRepository<BuildingEntrance, Long> {
  Optional<BuildingEntrance> findByBuildingIdAndCode(Long buildingId, String code);

  @EntityGraph(attributePaths = {"targetScene", "targetSpawnPoint"})
  List<BuildingEntrance> findByBuildingIdOrderByCodeAsc(Long buildingId);
}
