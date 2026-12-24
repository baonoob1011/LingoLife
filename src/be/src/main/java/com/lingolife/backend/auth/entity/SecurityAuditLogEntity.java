package com.lingolife.backend.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/** Code-first JPA entity for {@code security_audit_logs}. */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "security_audit_logs",
    indexes = {
      @Index(name = "security_audit_logs_created", columnList = "created_at"),
      @Index(name = "security_audit_logs_user_created", columnList = "user_id, created_at DESC"),
      @Index(
          name = "security_audit_logs_actor_created",
          columnList = "actor_user_id, created_at DESC")
    })
public class SecurityAuditLogEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @OnDelete(action = OnDeleteAction.SET_NULL)
  @JoinColumn(name = "user_id", foreignKey = @ForeignKey(name = "security_audit_logs_user_id_fkey"))
  private UserEntity user;

  @ManyToOne(fetch = FetchType.LAZY)
  @OnDelete(action = OnDeleteAction.SET_NULL)
  @JoinColumn(
      name = "actor_user_id",
      foreignKey = @ForeignKey(name = "security_audit_logs_actor_user_id_fkey"))
  private UserEntity actor;

  @Column(name = "event_type", nullable = false, length = 64)
  private String eventType;

  @Column(nullable = false, length = 24)
  private String result;

  @Column(name = "created_at", nullable = false)
  private OffsetDateTime createdAt;

  public SecurityAuditLogEntity(
      UserEntity user, UserEntity actor, String eventType, String result, OffsetDateTime now) {
    this.user = user;
    this.actor = actor;
    this.eventType = eventType;
    this.result = result;
    this.createdAt = now;
  }
}
