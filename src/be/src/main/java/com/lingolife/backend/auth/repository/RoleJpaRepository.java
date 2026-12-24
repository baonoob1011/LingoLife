package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.entity.RoleEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoleJpaRepository extends JpaRepository<RoleEntity, Long> {
  Optional<RoleEntity> findByName(String name);

  @Query(value = "SELECT id FROM roles WHERE name = :role FOR NO KEY UPDATE", nativeQuery = true)
  Optional<Long> lockIdByName(@Param("role") String role);
}
