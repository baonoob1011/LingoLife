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
import jakarta.persistence.UniqueConstraint;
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
 * Code-first JPA entity for {@code refresh_tokens}. The composite parent foreign key and the
 * partial one-active-token index are created by {@code db/schema-extras.sql}.
 */
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder
@Entity
@Table(
    name = "refresh_tokens",
    uniqueConstraints = {
      @UniqueConstraint(name = "refresh_tokens_token_hash_key", columnNames = "token_hash"),
      @UniqueConstraint(
          name = "refresh_tokens_parent_token_id_key",
          columnNames = "parent_token_id"),
      @UniqueConstraint(
          name = "refresh_tokens_id_session_id_token_family_id_key",
          columnNames = {"id", "session_id", "token_family_id"})
    },
    indexes = @Index(name = "refresh_tokens_session", columnList = "session_id, token_family_id"))
@Check(name = "refresh_tokens_token_hash_check", constraints = "octet_length(token_hash) = 32")
@Check(name = "refresh_tokens_check", constraints = "expires_at > issued_at")
public class RefreshTokenEntity extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  @JoinColumn(
      name = "session_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "refresh_tokens_session_id_fkey"))
  @Getter
  private AuthSessionEntity session;

  @Column(name = "token_hash", nullable = false, columnDefinition = "bytea")
  private byte[] tokenHash;

  @Column(name = "token_family_id", nullable = false)
  @Getter
  private Long tokenFamilyId;

  @Column(name = "parent_token_id")
  private Long parentTokenId;

  @Column(name = "issued_at", nullable = false)
  private OffsetDateTime issuedAt;

  @Column(name = "expires_at", nullable = false)
  @Getter
  private OffsetDateTime expiresAt;

  @Column(name = "consumed_at")
  @Getter
  private OffsetDateTime consumedAt;

  @Column(name = "revoked_at")
  @Getter
  private OffsetDateTime revokedAt;
}
