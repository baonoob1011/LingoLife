package com.lingolife.backend.auth.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/**
 * Code-first JPA entity for {@code auth_sessions}. The partial active-session index is created by
 * {@code db/schema-extras.sql}.
 */
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder
@Entity
@Table(
    name = "auth_sessions",
    indexes = @Index(name = "auth_sessions_expiry", columnList = "expires_at"))
@Check(name = "auth_sessions_check", constraints = "expires_at > created_at")
@Check(
    name = "auth_sessions_check1",
    constraints = "(revoked_at IS NULL) = (revoke_reason IS NULL)")
public class AuthSessionEntity extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  @JoinColumn(
      name = "user_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "auth_sessions_user_id_fkey"))
  @Getter
  private UserEntity user;

  @Column(name = "device_name", length = 120)
  private String deviceName;

  @Column(name = "user_agent", length = 512)
  private String userAgent;

  @Column(name = "last_active_at", nullable = false)
  private OffsetDateTime lastActiveAt;

  @Column(name = "expires_at", nullable = false)
  @Getter
  private OffsetDateTime expiresAt;

  @Column(name = "revoked_at")
  @Getter
  private OffsetDateTime revokedAt;

  @Column(name = "revoke_reason", length = 64)
  private String revokeReason;
}
