package com.lingolife.backend.auth.entity;

import com.lingolife.backend.auth.domain.User;
import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

/**
 * Code-first JPA entity for {@code users}. Case-insensitive unique indexes on email and username
 * are created by {@code db/schema-extras.sql}.
 */
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "users")
@Check(name = "users_status_check", constraints = "status IN ('ACTIVE', 'INACTIVE', 'LOCKED')")
@Check(
    name = "users_approval_status_check",
    constraints = "approval_status IN ('NOT_REQUIRED', 'PENDING', 'APPROVED', 'REJECTED')")
@Check(
    name = "users_identity_pair",
    constraints = "(identity_issuer IS NULL) = (identity_subject IS NULL)")
@Check(
    name = "users_identity_or_password",
    constraints = "identity_subject IS NOT NULL OR password_hash IS NOT NULL")
public class UserEntity extends BaseEntity {
  @Column(nullable = false, length = 254)
  @Getter
  private String email;

  @Column(nullable = false, length = 64)
  @Getter
  private String username;

  @Column(name = "password_hash")
  @Getter
  private String passwordHash;

  @Column(name = "display_name", nullable = false, length = 120)
  @Getter
  private String displayName;

  @Column(nullable = false, length = 20)
  @Getter
  private String status;

  @Column(name = "approval_status", nullable = false, length = 20)
  @Getter
  private String approvalStatus;

  @ColumnDefault("false")
  @Column(name = "email_verified", nullable = false)
  @Getter
  private boolean emailVerified;

  @Column(name = "password_changed_at", nullable = false)
  private OffsetDateTime passwordChangedAt;

  @ColumnDefault("0")
  @Column(nullable = false)
  private long version;

  @Column(name = "identity_issuer", length = 512)
  @Getter
  private String identityIssuer;

  @Column(name = "identity_subject")
  @Getter
  private String identitySubject;

  public UserEntity(
      Long id,
      String email,
      String username,
      String passwordHash,
      String displayName,
      String status,
      String approvalStatus,
      boolean emailVerified,
      OffsetDateTime now,
      String identityIssuer,
      String identitySubject) {

    this.email = email;
    this.username = username;
    this.passwordHash = passwordHash;
    this.displayName = displayName;
    this.status = status;
    this.approvalStatus = approvalStatus;
    this.emailVerified = emailVerified;
    this.passwordChangedAt = now;
    initializeTimestamps(now.toInstant());

    this.version = 0L;
    this.identityIssuer = identityIssuer;
    this.identitySubject = identitySubject;
  }

  public User toDomain() {
    return new User(
        getId(),
        email,
        username,
        passwordHash,
        displayName,
        status,
        approvalStatus,
        emailVerified,
        getCreatedAt().atOffset(ZoneOffset.UTC),
        identityIssuer,
        identitySubject);
  }
}
