package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.embeddable.BoundingBox3D;
import com.lingolife.backend.world.enums.SceneType;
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
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Playable 3D space: outdoor city scene, custom interior, generic GLB room, or auditorium. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "scenes",
    uniqueConstraints = @UniqueConstraint(name = "uk_scenes_code", columnNames = "code"),
    indexes = {
      @Index(name = "idx_scenes_world_id", columnList = "world_id"),
      @Index(name = "idx_scenes_building_id", columnList = "building_id")
    })
public class Scene extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int NAME_MAX_LENGTH = 150;
  private static final int TYPE_MAX_LENGTH = 24;
  private static final int STATUS_MAX_LENGTH = 20;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "world_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_scenes_world_id"))
  private World world;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "building_id", foreignKey = @ForeignKey(name = "fk_scenes_building_id"))
  private Building building;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "floor_id", foreignKey = @ForeignKey(name = "fk_scenes_floor_id"))
  private BuildingFloor floor;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "shell_asset_id", foreignKey = @ForeignKey(name = "fk_scenes_shell_asset_id"))
  private Asset shellAsset;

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
  @Column(name = "scene_type", nullable = false, length = TYPE_MAX_LENGTH)
  private SceneType sceneType;

  @NotNull @Embedded private BoundingBox3D bounds = new BoundingBox3D(-6, 0, -12, 6, 4, 0);

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = STATUS_MAX_LENGTH)
  private WorldEntityStatus status = WorldEntityStatus.ACTIVE;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "ambient_config", columnDefinition = "jsonb")
  private JsonNode ambientConfig;

  public Scene(
      World world,
      Building building,
      BuildingFloor floor,
      Asset shellAsset,
      String code,
      String name,
      SceneType sceneType,
      BoundingBox3D bounds) {
    this.world = world;
    this.building = building;
    this.floor = floor;
    this.shellAsset = shellAsset;
    this.code = code;
    this.name = name;
    this.sceneType = sceneType;
    this.bounds = bounds;
  }

  @Override
  public String toString() {
    return "Scene[id=" + getId() + ", code=" + code + ", type=" + sceneType + "]";
  }
}
