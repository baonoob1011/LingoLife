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
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/** Code-first schema definition for the {@code role_permissions} join table. */
@Entity
@Table(name = "role_permissions")
@IdClass(RolePermissionEntity.Key.class)
public class RolePermissionEntity {
  @Id
  @Column(name = "role_id")
  private Long roleId;

  @Id
  @Column(name = "permission_id")
  private Long permissionId;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  @JoinColumn(
      name = "role_id",
      insertable = false,
      updatable = false,
      foreignKey = @ForeignKey(name = "role_permissions_role_id_fkey"))
  private RoleEntity role;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  @JoinColumn(
      name = "permission_id",
      insertable = false,
      updatable = false,
      foreignKey = @ForeignKey(name = "role_permissions_permission_id_fkey"))
  private PermissionEntity permission;

  /** Composite primary key {@code (role_id, permission_id)}. */
  public record Key(Long roleId, Long permissionId) implements Serializable {}
}
