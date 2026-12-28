package com.lingolife.backend.world.repository;

import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.enums.SceneType;
import com.lingolife.backend.world.enums.WorldStatus;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SceneRepository extends JpaRepository<Scene, Long> {

  Optional<Scene> findByCode(String code);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select s from Scene s where s.id = :id")
  Optional<Scene> findByIdForInteriorUpdate(@Param("id") Long id);

  @Query("select s from Scene s join fetch s.world left join fetch s.shellAsset where s.id = :id")
  Optional<Scene> findByIdWithWorld(@Param("id") Long id);

  @Query("select s from Scene s join fetch s.world where s.code = :code")
  Optional<Scene> findByCodeWithWorld(@Param("code") String code);

  @Query("select s from Scene s join fetch s.world where s.status = :status order by s.id asc")
  List<Scene> findAllByStatusWithWorld(@Param("status") WorldStatus status);

  Optional<Scene> findFirstByStatusAndSceneTypeOrderByIdAsc(
      WorldStatus status, SceneType sceneType);
}
