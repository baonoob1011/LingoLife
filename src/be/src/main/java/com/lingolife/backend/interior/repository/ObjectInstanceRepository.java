package com.lingolife.backend.interior.repository;

import com.lingolife.backend.interior.entity.ObjectInstance;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface ObjectInstanceRepository extends JpaRepository<ObjectInstance, Long> {

  @Query(
      "select i from ObjectInstance i join fetch i.objectDefinition d "
          + "left join fetch d.asset left join fetch i.sceneZone left join fetch i.parentInstance "
          + "where i.scene.id = :sceneId order by i.code")
  @Transactional(readOnly = true)
  List<ObjectInstance> findSceneLayout(@Param("sceneId") Long sceneId);

  Optional<ObjectInstance> findByCode(String code);
}
