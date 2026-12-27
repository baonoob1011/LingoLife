package com.lingolife.backend.user.repository;

import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.enums.UserStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long> {
  Optional<User> findByCognitoSub(String cognitoSub);

  boolean existsByCognitoSub(String cognitoSub);

  Optional<User> findByEmail(String email);

  Optional<User> findByEmailIgnoreCase(String email);

  @EntityGraph(attributePaths = "roles")
  List<User> findAllByOrderByIdAsc();

  @EntityGraph(attributePaths = "roles")
  Optional<User> findWithRolesById(Long id);

  long countByStatus(UserStatus status);

  @Query("select count(distinct u.id) from User u join u.roles r where r.id = :roleId")
  long countByRoleId(@Param("roleId") Long roleId);

  @Query(
      "select count(distinct u.id) from User u join u.roles r where r.code = :roleCode and u.status = :status")
  long countByRoleCodeAndStatus(
      @Param("roleCode") String roleCode, @Param("status") UserStatus status);

  @Query(
      "select distinct r.code from User u join u.roles r where u.id = :userId and r.active = true")
  List<String> findActiveRoleCodes(@Param("userId") Long userId);

  @Query(
      "select distinct p.code from User u join u.roles r join r.permissions p where u.id = :userId and r.active = true and p.active = true")
  List<String> findEffectivePermissionCodes(@Param("userId") Long userId);
}
