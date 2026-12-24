package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.entity.UserRoleEntity;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRoleJpaRepository extends JpaRepository<UserRoleEntity, UserRoleEntity.Key> {
  @Query("SELECT count(ur) > 0 FROM UserRoleEntity ur JOIN ur.role r WHERE r.name = :role")
  boolean existsByRoleName(@Param("role") String role);

  @Query(
      """
      SELECT count(ur) > 0 FROM UserRoleEntity ur
      JOIN ur.role r JOIN ur.user u
      WHERE r.name = :role AND u.approvalStatus = :approval
      """)
  boolean existsApprovedByRoleName(@Param("role") String role, @Param("approval") String approval);

  @Query(
      """
      SELECT r.name FROM UserRoleEntity ur JOIN ur.role r
      WHERE ur.userId = :userId ORDER BY r.name
      """)
  List<String> findRoleNamesByUserId(@Param("userId") Long userId);

  @Query(
      """
      SELECT ur.userId, r.name FROM UserRoleEntity ur JOIN ur.role r
      WHERE ur.userId IN :userIds ORDER BY r.name
      """)
  List<Object[]> findRoleNamesByUserIds(@Param("userIds") Collection<Long> userIds);
}
