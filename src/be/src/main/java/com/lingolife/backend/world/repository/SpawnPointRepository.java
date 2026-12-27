package com.lingolife.backend.world.repository;

import com.lingolife.backend.world.entity.SpawnPoint;
import com.lingolife.backend.world.enums.SceneType;
import com.lingolife.backend.world.enums.SpawnType;
import com.lingolife.backend.world.enums.WorldStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SpawnPointRepository extends JpaRepository<SpawnPoint, Long> {

  Optional<SpawnPoint> findBySceneIdAndCode(Long sceneId, String code);

  @Query(
      """
      select sp from SpawnPoint sp
      join fetch sp.scene s
      join fetch s.world w
      where sp.spawnType = :spawnType
        and s.status = :activeStatus
        and w.status = :activeStatus
        and s.sceneType = :sceneType
      order by sp.id asc
      """)
  List<SpawnPoint> findValidEntrySpawns(
      @Param("spawnType") SpawnType spawnType,
      @Param("activeStatus") WorldStatus activeStatus,
      @Param("sceneType") SceneType sceneType);

  @Query(
      """
      select sp from SpawnPoint sp
      join fetch sp.scene s
      join fetch s.world w
      where sp.scene.id = :sceneId
        and sp.spawnType = :spawnType
        and s.status = :activeStatus
        and w.status = :activeStatus
      order by sp.id asc
      """)
  List<SpawnPoint> findBySceneIdAndSpawnTypeActive(
      @Param("sceneId") Long sceneId,
      @Param("spawnType") SpawnType spawnType,
      @Param("activeStatus") WorldStatus activeStatus);
}
