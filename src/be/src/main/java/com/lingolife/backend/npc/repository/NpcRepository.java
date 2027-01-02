package com.lingolife.backend.npc.repository;

import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.world.enums.WorldStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NpcRepository extends JpaRepository<Npc, Long> {

  @EntityGraph(attributePaths = {"role", "building"})
  Optional<Npc> findByNpcCode(String npcCode);

  @Query(
      "select npc from Npc npc join fetch npc.role join fetch npc.scene "
          + "left join fetch npc.building order by npc.npcCode")
  List<Npc> findAllWithSceneBindings();

  @Query(
      "select npc from Npc npc "
          + "join fetch npc.role role "
          + "join fetch npc.scene scene "
          + "join fetch scene.world world "
          + "left join fetch npc.building building "
          + "left join fetch npc.spawnPoint spawnPoint "
          + "where world.id = :worldId and scene.id = :sceneId "
          + "and world.status = :activeStatus and scene.status = :activeStatus "
          + "and npc.active = true and role.active = true "
          + "and (building is null or building.status = :activeStatus) "
          + "and spawnPoint is not null order by npc.npcCode")
  List<Npc> findActiveForScene(
      @Param("worldId") Long worldId,
      @Param("sceneId") Long sceneId,
      @Param("activeStatus") WorldStatus activeStatus);

  @Query(
      "select count(npc) from Npc npc join npc.scene scene "
          + "where scene.world.id = :worldId and scene.id = :sceneId "
          + "and npc.active = true and npc.spawnPoint is null")
  long countActiveWithoutSpawn(@Param("worldId") Long worldId, @Param("sceneId") Long sceneId);
}
