package com.lingolife.backend.permission.repository;

import com.lingolife.backend.permission.entity.Permission;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PermissionRepository extends JpaRepository<Permission, Long> {
  Optional<Permission> findByCode(String code);

  boolean existsByCode(String code);

  List<Permission> findByActiveTrue();
}
