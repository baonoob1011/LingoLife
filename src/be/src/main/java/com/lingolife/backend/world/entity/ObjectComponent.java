package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.enums.ObjectComponentType;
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
import jakarta.validation.constraints.NotNull;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Composable capability attached to an {@link ObjectDefinition} with validated JSONB config. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "object_components",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_object_components_def_type",
            columnNames = {"object_definition_id", "component_type"}),
    indexes = @Index(name = "idx_object_components_def_id", columnList = "object_definition_id"))
@Check(name = "chk_object_components_schema_version", constraints = "schema_version >= 1")
public class ObjectComponent extends BaseEntity {
  private static final int TYPE_MAX_LENGTH = 30;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "object_definition_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_object_components_def_id"))
  private ObjectDefinition objectDefinition;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "component_type", nullable = false, length = TYPE_MAX_LENGTH)
  private ObjectComponentType componentType;

  @Min(1)
  @Column(name = "schema_version", nullable = false)
  private int schemaVersion = 1;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private JsonNode config;

  @ColumnDefault("true")
  @Column(name = "is_enabled", nullable = false)
  private boolean enabled = true;

  public ObjectComponent(
      ObjectDefinition objectDefinition,
      ObjectComponentType componentType,
      int schemaVersion,
      JsonNode config) {
    this.objectDefinition = objectDefinition;
    this.componentType = componentType;
    this.schemaVersion = schemaVersion;
    this.config = config;
  }

  @Override
  public String toString() {
    return "ObjectComponent[id=" + getId() + ", type=" + componentType + "]";
  }
}
