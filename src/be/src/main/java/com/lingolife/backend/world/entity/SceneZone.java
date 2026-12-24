package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.embeddable.BoundingBox3D;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Functional area inside a {@link Scene} (e.g., Main Bar, Vitamins Aisle, Cylinder Storage). */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "scene_zones",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_scene_zones_scene_code",
            columnNames = {"scene_id", "code"}),
    indexes = @Index(name = "idx_scene_zones_scene_id", columnList = "scene_id"))
public class SceneZone extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int NAME_MAX_LENGTH = 150;
  private static final int TYPE_MAX_LENGTH = 40;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "scene_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_scene_zones_scene_id"))
  private Scene scene;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @NotBlank
  @Size(max = TYPE_MAX_LENGTH)
  @Column(name = "zone_type", nullable = false, length = TYPE_MAX_LENGTH)
  private String zoneType = "FUNCTIONAL";

  @NotNull @Embedded private BoundingBox3D bounds = new BoundingBox3D(0, 0, 0, 0, 0, 0);

  @ColumnDefault("false")
  @Column(name = "is_restricted", nullable = false)
  private boolean restricted;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private JsonNode metadata;

  public SceneZone(
      Scene scene,
      String code,
      String name,
      String zoneType,
      BoundingBox3D bounds,
      boolean restricted) {
    this.scene = scene;
    this.code = code;
    this.name = name;
    this.zoneType = zoneType;
    this.bounds = bounds;
    this.restricted = restricted;
  }

  @Override
  public String toString() {
    return "SceneZone[id=" + getId() + ", code=" + code + "]";
  }
}
