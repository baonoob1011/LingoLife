package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.embeddable.Transform3D;
import com.lingolife.backend.world.enums.CoordinateSpace;
import com.lingolife.backend.world.enums.WorldEntityStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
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
import jakarta.persistence.Version;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Concrete 3D object placed inside a {@link Scene}, referencing an {@link ObjectDefinition} and
 * optionally nested under a {@code parentInstance} using local transforms.
 */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "object_instances",
    uniqueConstraints = @UniqueConstraint(name = "uk_object_instances_code", columnNames = "code"),
    indexes = {
      @Index(name = "idx_object_instances_scene_id", columnList = "scene_id"),
      @Index(name = "idx_object_instances_zone_id", columnList = "scene_zone_id"),
      @Index(name = "idx_object_instances_def_id", columnList = "object_definition_id"),
      @Index(name = "idx_object_instances_parent_id", columnList = "parent_instance_id")
    })
@Check(
    name = "chk_object_instances_no_self_parent",
    constraints = "parent_instance_id IS NULL OR parent_instance_id <> id")
public class ObjectInstance extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 120;
  private static final int NAME_MAX_LENGTH = 150;
  private static final int SPACE_MAX_LENGTH = 16;
  private static final int STATUS_MAX_LENGTH = 20;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "scene_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_object_instances_scene_id"))
  private Scene scene;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(
      name = "scene_zone_id",
      foreignKey = @ForeignKey(name = "fk_object_instances_zone_id"))
  private SceneZone sceneZone;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "object_definition_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_object_instances_def_id"))
  private ObjectDefinition objectDefinition;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(
      name = "parent_instance_id",
      foreignKey = @ForeignKey(name = "fk_object_instances_parent_id"))
  private ObjectInstance parentInstance;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "coordinate_space", nullable = false, length = SPACE_MAX_LENGTH)
  private CoordinateSpace coordinateSpace = CoordinateSpace.SCENE;

  @NotNull @Embedded private Transform3D transform = new Transform3D();

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "property_overrides", columnDefinition = "jsonb")
  private JsonNode propertyOverrides;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = STATUS_MAX_LENGTH)
  private WorldEntityStatus status = WorldEntityStatus.ACTIVE;

  @Setter(AccessLevel.NONE)
  @Version
  @ColumnDefault("0")
  @Column(nullable = false)
  private long version;

  public ObjectInstance(
      Scene scene,
      SceneZone sceneZone,
      ObjectDefinition objectDefinition,
      ObjectInstance parentInstance,
      String code,
      String name,
      CoordinateSpace coordinateSpace,
      Transform3D transform,
      JsonNode propertyOverrides) {
    this.scene = scene;
    this.sceneZone = sceneZone;
    this.objectDefinition = objectDefinition;
    this.parentInstance = parentInstance;
    this.code = code;
    this.name = name;
    this.coordinateSpace = coordinateSpace;
    this.transform = transform;
    this.propertyOverrides = propertyOverrides;
  }

  @Override
  public String toString() {
    return "ObjectInstance[id=" + getId() + ", code=" + code + "]";
  }
}
