package com.lingolife.backend.auth.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** Code-first JPA entity for {@code roles}; seed rows live in {@code db/schema-extras.sql}. */
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "roles",
    uniqueConstraints = @UniqueConstraint(name = "roles_name_key", columnNames = "name"))
public class RoleEntity extends BaseEntity {
  @Column(nullable = false, length = 64)
  @Getter
  private String name;

  @Column(nullable = false, columnDefinition = "text")
  @Getter
  private String description;
}
