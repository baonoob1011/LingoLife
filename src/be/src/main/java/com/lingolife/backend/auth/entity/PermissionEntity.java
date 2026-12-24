package com.lingolife.backend.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Code-first schema definition for {@code permissions}; seed rows live in {@code
 * db/schema-extras.sql}.
 */
@Entity
@Table(
    name = "permissions",
    uniqueConstraints = @UniqueConstraint(name = "permissions_name_key", columnNames = "name"))
public class PermissionEntity {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 64)
  private String name;

  @Column(nullable = false, columnDefinition = "text")
  private String description;
}
