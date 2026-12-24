package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.entity.AuthSessionEntity;
import jakarta.persistence.LockModeType;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuthSessionJpaRepository extends JpaRepository<AuthSessionEntity, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT s FROM AuthSessionEntity s WHERE s.id = :id")
  Optional<AuthSessionEntity> findByIdForUpdate(@Param("id") Long id);

  @Query(
      """
      SELECT count(s) > 0 FROM AuthSessionEntity s JOIN s.user u
      WHERE s.id = :session AND u.id = :user AND s.revokedAt IS NULL
        AND s.expiresAt > CURRENT_TIMESTAMP AND u.status = :status
        AND u.approvalStatus IN :approvals
      """)
  boolean isSessionActive(
      @Param("session") Long session,
      @Param("user") Long user,
      @Param("status") String status,
      @Param("approvals") Collection<String> approvals);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      """
      SELECT s FROM AuthSessionEntity s
      WHERE s.user.id = :userId AND s.revokedAt IS NULL ORDER BY s.id
      """)
  List<AuthSessionEntity> findActiveByUserIdForUpdate(@Param("userId") Long userId);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("UPDATE AuthSessionEntity s SET s.lastActiveAt = :now WHERE s.id = :id")
  int updateLastActiveAt(@Param("id") Long id, @Param("now") OffsetDateTime now);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      """
      UPDATE AuthSessionEntity s
      SET s.revokedAt = :now, s.revokeReason = :reason
      WHERE s.id = :id AND s.revokedAt IS NULL
      """)
  int revokeActive(
      @Param("id") Long id, @Param("now") OffsetDateTime now, @Param("reason") String reason);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      """
      UPDATE AuthSessionEntity s
      SET s.revokedAt = :now, s.revokeReason = :reason
      WHERE s.id = :id
      """)
  int revoke(
      @Param("id") Long id, @Param("now") OffsetDateTime now, @Param("reason") String reason);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      """
      UPDATE AuthSessionEntity s
      SET s.revokedAt = :now, s.revokeReason = :reason
      WHERE s.id IN :ids
      """)
  int revokeByIds(
      @Param("ids") Collection<Long> ids,
      @Param("now") OffsetDateTime now,
      @Param("reason") String reason);
}
