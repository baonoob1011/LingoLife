package com.lingolife.backend.world.repository;

import com.lingolife.backend.world.entity.World;
import com.lingolife.backend.world.enums.WorldStatus;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorldRepository extends JpaRepository<World, Long> {

  Optional<World> findByCode(String code);

  Optional<World> findFirstByStatusOrderByIdAsc(WorldStatus status);
}
