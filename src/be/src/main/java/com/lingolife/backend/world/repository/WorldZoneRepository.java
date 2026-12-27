package com.lingolife.backend.world.repository;

import com.lingolife.backend.world.entity.WorldZone;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorldZoneRepository extends JpaRepository<WorldZone, Long> {
  Optional<WorldZone> findByCode(String code);
}
