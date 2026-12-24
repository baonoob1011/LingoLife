package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.entity.UserEntity;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserJpaRepository
    extends JpaRepository<UserEntity, Long>, JpaSpecificationExecutor<UserEntity> {
  @Query(
      "SELECT u FROM UserEntity u WHERE lower(u.email) = lower(:value) OR lower(u.username) = lower(:value)")
  Optional<UserEntity> findByIdentifier(@Param("value") String value);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT u FROM UserEntity u WHERE u.id = :id")
  Optional<UserEntity> findByIdForUpdate(@Param("id") Long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "SELECT u FROM UserEntity u WHERE lower(u.email) = lower(:value) OR lower(u.username) = lower(:value)")
  Optional<UserEntity> findByIdentifierForUpdate(@Param("value") String value);

  Optional<UserEntity> findByIdentityIssuerAndIdentitySubject(
      String identityIssuer, String identitySubject);

  @Query(
      """
      SELECT count(u) > 0 FROM UserEntity u
      WHERE lower(u.email) = lower(:email) OR lower(u.username) = lower(:username)
      """)
  boolean identityFieldsExist(@Param("email") String email, @Param("username") String username);

  @Query(
      """
      SELECT count(u) > 0 FROM UserEntity u
      WHERE lower(u.username) = lower(:username) AND u.id <> :id
      """)
  boolean usernameExistsForOtherUser(@Param("username") String username, @Param("id") Long id);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      """
      UPDATE UserEntity u
      SET u.emailVerified = :verified, u.updatedAt = :now, u.version = u.version + 1
      WHERE u.id = :id AND u.emailVerified <> :verified
      """)
  int syncEmailVerification(
      @Param("id") Long id, @Param("verified") boolean verified, @Param("now") Instant now);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      """
      UPDATE UserEntity u
      SET u.identityIssuer = :issuer, u.identitySubject = :subject,
          u.passwordHash = NULL, u.updatedAt = :now, u.version = u.version + 1
      WHERE u.id = :id AND u.identitySubject IS NULL
      """)
  int linkIdentity(
      @Param("id") Long id,
      @Param("issuer") String issuer,
      @Param("subject") String subject,
      @Param("now") Instant now);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      """
      UPDATE UserEntity u
      SET u.username = :username, u.displayName = :displayName,
          u.updatedAt = :now, u.version = u.version + 1
      WHERE u.id = :id
      """)
  int updateProfile(
      @Param("id") Long id,
      @Param("username") String username,
      @Param("displayName") String displayName,
      @Param("now") Instant now);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      """
      UPDATE UserEntity u
      SET u.approvalStatus = :approval, u.updatedAt = :now, u.version = u.version + 1
      WHERE u.id = :id
      """)
  int updateApproval(
      @Param("id") Long id, @Param("approval") String approval, @Param("now") Instant now);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      """
      UPDATE UserEntity u
      SET u.status = :status, u.updatedAt = :now, u.version = u.version + 1
      WHERE u.id = :id
      """)
  int updateStatus(@Param("id") Long id, @Param("status") String status, @Param("now") Instant now);

  @Query(
      """
      SELECT count(u) > 0 FROM UserRoleEntity ur
      JOIN ur.user u JOIN ur.role r
      WHERE r.name = :role AND u.approvalStatus = :approval
        AND u.identitySubject IS NOT NULL AND u.identityIssuer = :issuer
      """)
  boolean hasLinkedApprovedAdmin(
      @Param("issuer") String issuer,
      @Param("role") String role,
      @Param("approval") String approval);

  @Query(
      """
      SELECT count(DISTINCT u.id) FROM UserRoleEntity ur
      JOIN ur.user u JOIN ur.role r
      WHERE u.status = :status AND u.approvalStatus = :approval AND r.name = :role
      """)
  long activeAdminCount(
      @Param("status") String status,
      @Param("approval") String approval,
      @Param("role") String role);
}
