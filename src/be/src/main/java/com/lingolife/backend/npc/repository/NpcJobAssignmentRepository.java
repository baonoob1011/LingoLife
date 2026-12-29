package com.lingolife.backend.npc.repository;

import com.lingolife.backend.npc.entity.NpcJobAssignment;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcJobAssignmentRepository extends JpaRepository<NpcJobAssignment, Long> {

  boolean existsByNpcIdAndRoleIdAndSceneId(Long npcId, Long roleId, Long sceneId);
}
