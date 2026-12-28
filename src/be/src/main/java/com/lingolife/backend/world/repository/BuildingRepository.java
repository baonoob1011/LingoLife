package com.lingolife.backend.world.repository;

import com.lingolife.backend.world.entity.Building;
import com.lingolife.backend.world.enums.WorldStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BuildingRepository extends JpaRepository<Building, Long> {
  boolean existsByIdAndWorldId(Long id, Long worldId);

  Optional<Building> findByCode(String code);

  @EntityGraph(
      attributePaths = {
        "world",
        "zone",
        "buildingType",
        "entrances",
        "entrances.targetScene",
        "entrances.targetSpawnPoint"
      })
  Optional<Building> findByCodeAndStatus(String code, WorldStatus status);

  @EntityGraph(
      attributePaths = {
        "world",
        "zone",
        "buildingType",
        "entrances",
        "entrances.targetScene",
        "entrances.targetSpawnPoint"
      })
  List<Building> findByWorldCodeAndStatusOrderByCodeAsc(String worldCode, WorldStatus status);
}
