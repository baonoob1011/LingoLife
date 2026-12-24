package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.enums.WorldEntityStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Reusable blueprint for any 3D object type (e.g., REFRIGERATOR, ESPRESSO_MACHINE, SEAT_CHAIR).
 * Shared by any number of {@link ObjectInstance} placements across scenes.
 */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "object_definitions",
    uniqueConstraints =
        @UniqueConstraint(name = "uk_object_definitions_code", columnNames = "code"),
    indexes = {
      @Index(name = "idx_object_definitions_category_id", columnList = "category_id"),
      @Index(name = "idx_object_definitions_asset_id", columnList = "asset_id")
    })
@Check(name = "chk_object_definitions_schema_version", constraints = "schema_version >= 1")
public class ObjectDefinition extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int NAME_MAX_LENGTH = 150;
  private static final int STATUS_MAX_LENGTH = 20;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "category_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_object_definitions_category_id"))
  private ObjectCategory category;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "asset_id", foreignKey = @ForeignKey(name = "fk_object_definitions_asset_id"))
  private Asset asset;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @Column(columnDefinition = "text")
  private String description;

  @Min(1)
  @Column(name = "schema_version", nullable = false)
  private int schemaVersion = 1;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "default_properties", columnDefinition = "jsonb")
  private JsonNode defaultProperties;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = STATUS_MAX_LENGTH)
  private WorldEntityStatus status = WorldEntityStatus.ACTIVE;

  public ObjectDefinition(
      ObjectCategory category,
      Asset asset,
      String code,
      String name,
      String description,
      JsonNode defaultProperties) {
    this.category = category;
    this.asset = asset;
    this.code = code;
    this.name = name;
    this.description = description;
    this.defaultProperties = defaultProperties;
  }

  @Override
  public String toString() {
    return "ObjectDefinition[id=" + getId() + ", code=" + code + "]";
  }
}
