package com.lingolife.backend.world.repository;

import com.lingolife.backend.world.entity.BuildingType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BuildingTypeRepository extends JpaRepository<BuildingType, Long> {
  Optional<BuildingType> findByCode(String code);
}
