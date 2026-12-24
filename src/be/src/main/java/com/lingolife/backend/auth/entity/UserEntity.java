package com.lingolife.backend.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

/**
 * Code-first JPA entity for {@code users}. Case-insensitive unique indexes on email and username
 * are created by {@code db/schema-extras.sql}.
 */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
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
public class UserEntity {
  @Id private UUID id;

  @Column(nullable = false, length = 254)
  private String email;

  @Column(nullable = false, length = 64)
  private String username;

  @Column(name = "password_hash")
  private String passwordHash;

  @Column(name = "display_name", nullable = false, length = 120)
  private String displayName;

  @Column(nullable = false, length = 20)
  private String status;

  @Column(name = "approval_status", nullable = false, length = 20)
  private String approvalStatus;

  @ColumnDefault("false")
  @Column(name = "email_verified", nullable = false)
  private boolean emailVerified;

  @Column(name = "password_changed_at", nullable = false)
  private OffsetDateTime passwordChangedAt;

  @Column(name = "created_at", nullable = false)
  private OffsetDateTime createdAt;

  @Column(name = "updated_at", nullable = false)
  private OffsetDateTime updatedAt;

  @ColumnDefault("0")
  @Column(nullable = false)
  private long version;

  @Column(name = "identity_issuer", length = 512)
  private String identityIssuer;

  @Column(name = "identity_subject")
  private String identitySubject;

  public UserEntity(
      UUID id,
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
    this.id = id;
    this.email = email;
    this.username = username;
    this.passwordHash = passwordHash;
    this.displayName = displayName;
    this.status = status;
    this.approvalStatus = approvalStatus;
    this.emailVerified = emailVerified;
    this.passwordChangedAt = now;
    this.createdAt = now;
    this.updatedAt = now;
    this.version = 0L;
    this.identityIssuer = identityIssuer;
    this.identitySubject = identitySubject;
  }

  public UUID getId() {
    return id;
  }

  public String getEmail() {
    return email;
  }

  public String getUsername() {
    return username;
  }

  public String getPasswordHash() {
    return passwordHash;
  }

  public String getDisplayName() {
    return displayName;
  }

  public String getStatus() {
    return status;
  }

  public String getApprovalStatus() {
    return approvalStatus;
  }

  public boolean isEmailVerified() {
    return emailVerified;
  }

  public OffsetDateTime getCreatedAt() {
    return createdAt;
  }

  public String getIdentityIssuer() {
    return identityIssuer;
  }

  public String getIdentitySubject() {
    return identitySubject;
  }

  public User toDomain() {
    return new User(
        id,
        email,
        username,
        passwordHash,
        displayName,
        status,
        approvalStatus,
        emailVerified,
        createdAt,
        identityIssuer,
        identitySubject);
  }
}
