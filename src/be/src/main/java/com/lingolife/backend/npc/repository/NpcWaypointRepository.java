package com.lingolife.backend.npc.repository;

import com.lingolife.backend.npc.entity.NpcWaypoint;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcWaypointRepository extends JpaRepository<NpcWaypoint, Long> {
  Optional<NpcWaypoint> findBySceneIdAndWaypointCode(Long sceneId, String waypointCode);

  List<NpcWaypoint> findBySceneIdAndActiveTrueOrderByWaypointCode(Long sceneId);
}
