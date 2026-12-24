package com.lingolife.backend.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.io.Serializable;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/** Code-first JPA entity for the {@code user_roles} join table. */
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(name = "user_roles")
@IdClass(UserRoleEntity.Key.class)
public class UserRoleEntity {
  @Id
  @Column(name = "user_id")
  @Getter
  private Long userId;

  @Id
  @Column(name = "role_id")
  @Getter
  private Long roleId;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  @JoinColumn(
      name = "user_id",
      insertable = false,
      updatable = false,
      foreignKey = @ForeignKey(name = "user_roles_user_id_fkey"))
  private UserEntity user;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "role_id",
      insertable = false,
      updatable = false,
      foreignKey = @ForeignKey(name = "user_roles_role_id_fkey"))
  private RoleEntity role;

  public UserRoleEntity(Long userId, Long roleId) {
    this.userId = userId;
    this.roleId = roleId;
  }

  /** Composite primary key {@code (user_id, role_id)}. */
  public record Key(Long userId, Long roleId) implements Serializable {}
}
