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
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/** Code-first schema definition for {@code verification_tokens}. */
@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(
    name = "verification_tokens",
    uniqueConstraints =
        @UniqueConstraint(name = "verification_tokens_token_hash_key", columnNames = "token_hash"),
    indexes = {
      @Index(name = "verification_tokens_user_type", columnList = "user_id, token_type"),
      @Index(name = "verification_tokens_expiry", columnList = "expires_at")
    })
@Check(name = "verification_tokens_token_hash_check", constraints = "octet_length(token_hash) = 32")
@Check(
    name = "verification_tokens_token_type_check",
    constraints = "token_type IN ('EMAIL_VERIFICATION', 'PASSWORD_RESET')")
@Check(name = "verification_tokens_check", constraints = "expires_at > created_at")
public class VerificationTokenEntity extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  @JoinColumn(
      name = "user_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "verification_tokens_user_id_fkey"))
  private UserEntity user;

  @Column(name = "token_hash", nullable = false, columnDefinition = "bytea")
  private byte[] tokenHash;

  @Column(name = "token_type", nullable = false, length = 24)
  private String tokenType;

  @Column(name = "expires_at", nullable = false)
  private OffsetDateTime expiresAt;

  @Column(name = "consumed_at")
  private OffsetDateTime consumedAt;
}
