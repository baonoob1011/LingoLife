package com.lingolife.backend.interior.repository;

import com.lingolife.backend.interior.entity.SceneZone;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SceneZoneRepository extends JpaRepository<SceneZone, Long> {

  List<SceneZone> findBySceneIdOrderByCodeAsc(Long sceneId);
}
