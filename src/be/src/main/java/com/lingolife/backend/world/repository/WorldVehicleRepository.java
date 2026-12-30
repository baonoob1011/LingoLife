package com.lingolife.backend.world.repository;

import com.lingolife.backend.world.entity.WorldVehicle;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorldVehicleRepository extends JpaRepository<WorldVehicle, Long> {

  List<WorldVehicle> findByWorldCodeAndActiveTrueOrderBySortOrderAsc(String worldCode);

  List<WorldVehicle> findByWorldId(Long worldId);

  Optional<WorldVehicle> findByWorldIdAndVehicleCode(Long worldId, String vehicleCode);

  boolean existsByWorldIdAndVehicleCode(Long worldId, String vehicleCode);
}
