package com.lingolife.backend.world.repository;

import com.lingolife.backend.world.entity.SceneTransition;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SceneTransitionRepository extends JpaRepository<SceneTransition, Long> {

  Optional<SceneTransition> findByCode(String code);

  @Query(
      """
      select t from SceneTransition t
      join fetch t.fromScene fs
      join fetch t.toScene ts
      join fetch ts.world w
      left join fetch t.targetSpawnPoint sp
      where t.fromScene.id = :fromSceneId
        and t.active = true
      """)
  List<SceneTransition> findActiveByFromSceneId(@Param("fromSceneId") Long fromSceneId);

  @Query(
      """
      select t from SceneTransition t
      join fetch t.fromScene fs
      join fetch t.toScene ts
      join fetch ts.world w
      left join fetch t.targetSpawnPoint sp
      where t.code = :code
        and t.active = true
      """)
  Optional<SceneTransition> findActiveByCode(@Param("code") String code);
}
