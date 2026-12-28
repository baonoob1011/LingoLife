package com.lingolife.backend.interior.repository;

import com.lingolife.backend.interior.entity.BuildingFloor;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BuildingFloorRepository extends JpaRepository<BuildingFloor, Long> {

  List<BuildingFloor> findByBuildingIdOrderByFloorNumberAsc(Long buildingId);
}
