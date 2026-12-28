package com.lingolife.backend.interior.repository;

import com.lingolife.backend.interior.entity.ObjectDefinition;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ObjectDefinitionRepository extends JpaRepository<ObjectDefinition, Long> {

  Optional<ObjectDefinition> findByCode(String code);

  @EntityGraph(attributePaths = "asset")
  List<ObjectDefinition> findByStatusOrderByCodeAsc(String status);
}
