package com.lingolife.backend.npc.repository;

import com.lingolife.backend.npc.entity.NpcRoutineStep;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcRoutineStepRepository extends JpaRepository<NpcRoutineStep, Long> {
  List<NpcRoutineStep> findByRoutineIdOrderBySequenceNumber(Long routineId);
}
