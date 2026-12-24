package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.embeddable.Vector3;
import jakarta.persistence.AttributeOverride;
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
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;

/** Doorway/portal trigger on a {@link Building} linking the outdoor street to an interior scene. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "building_entrances",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_building_entrances_building_code",
            columnNames = {"building_id", "code"}),
    indexes = @Index(name = "idx_building_entrances_building_id", columnList = "building_id"))
public class BuildingEntrance extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int NAME_MAX_LENGTH = 120;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "building_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_building_entrances_building_id"))
  private Building building;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "floor_id", foreignKey = @ForeignKey(name = "fk_building_entrances_floor_id"))
  private BuildingFloor floor;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @NotNull
  @Embedded
  @AttributeOverride(name = "x", column = @Column(name = "pos_x", nullable = false))
  @AttributeOverride(name = "y", column = @Column(name = "pos_y", nullable = false))
  @AttributeOverride(name = "z", column = @Column(name = "pos_z", nullable = false))
  private Vector3 portalPosition = Vector3.zero();

  @Positive
  @Column(name = "trigger_radius", nullable = false)
  private double triggerRadius = 1.15;

  @Column(name = "facing_yaw", nullable = false)
  private double facingYaw;

  @Size(max = CODE_MAX_LENGTH)
  @Column(name = "target_scene_code", length = CODE_MAX_LENGTH)
  private String targetSceneCode;

  @Size(max = CODE_MAX_LENGTH)
  @Column(name = "target_spawn_code", length = CODE_MAX_LENGTH)
  private String targetSpawnCode;

  @ColumnDefault("true")
  @Column(name = "is_primary", nullable = false)
  private boolean primary = true;

  public BuildingEntrance(
      Building building,
      BuildingFloor floor,
      String code,
      String name,
      Vector3 portalPosition,
      double triggerRadius,
      double facingYaw,
      String targetSceneCode,
      String targetSpawnCode,
      boolean primary) {
    this.building = building;
    this.floor = floor;
    this.code = code;
    this.name = name;
    this.portalPosition = portalPosition;
    this.triggerRadius = triggerRadius;
    this.facingYaw = facingYaw;
    this.targetSceneCode = targetSceneCode;
    this.targetSpawnCode = targetSpawnCode;
    this.primary = primary;
  }

  @Override
  public String toString() {
    return "BuildingEntrance[id=" + getId() + ", code=" + code + "]";
  }
}
