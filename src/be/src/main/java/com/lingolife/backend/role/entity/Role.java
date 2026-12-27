package com.lingolife.backend.role.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.permission.entity.Permission;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "roles", uniqueConstraints = @UniqueConstraint(columnNames = "code"))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Role extends BaseEntity {

  @Column(nullable = false)
  @Setter(AccessLevel.NONE)
  private String code;

  private String name;

  private String description;

  @Column(name = "system_role", nullable = false)
  @Setter(AccessLevel.NONE)
  private boolean systemRole;

  @Builder.Default
  @Column(nullable = false)
  @Setter(AccessLevel.NONE)
  private boolean active = true;

  @Builder.Default
  @ManyToMany(fetch = FetchType.LAZY)
  @JoinTable(
      name = "role_permissions",
      joinColumns = @JoinColumn(name = "role_id"),
      inverseJoinColumns = @JoinColumn(name = "permission_id"))
  @Setter(AccessLevel.NONE)
  private Set<Permission> permissions = new HashSet<>();

  public Set<Permission> getPermissions() {
    return Collections.unmodifiableSet(permissions);
  }

  public void setPermissions(Set<Permission> permissions) {
    this.permissions = new HashSet<>(permissions);
  }
}
