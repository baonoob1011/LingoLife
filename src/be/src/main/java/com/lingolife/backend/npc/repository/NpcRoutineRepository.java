package com.lingolife.backend.npc.repository;

import com.lingolife.backend.npc.entity.NpcRoutine;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcRoutineRepository extends JpaRepository<NpcRoutine, Long> {
  Optional<NpcRoutine> findByRoleIdAndRoutineCode(Long roleId, String routineCode);
}
