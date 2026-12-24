package com.lingolife.backend.auth.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Code-first schema definition for {@code permissions}; seed rows live in {@code
 * db/schema-extras.sql}.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(
    name = "permissions",
    uniqueConstraints = @UniqueConstraint(name = "permissions_name_key", columnNames = "name"))
public class PermissionEntity extends BaseEntity {
  @Column(nullable = false, length = 64)
  private String name;

  @Column(nullable = false, columnDefinition = "text")
  private String description;
}
