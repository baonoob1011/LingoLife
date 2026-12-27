package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "building_entrances",
    uniqueConstraints = @UniqueConstraint(columnNames = {"building_id", "code"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class BuildingEntrance extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "building_id", nullable = false)
  private Building building;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "world_id", nullable = false)
  private World world;

  @Column(nullable = false, length = 80)
  private String code;

  @Column(nullable = false, length = 120)
  private String name;

  @Builder.Default
  @Column(name = "is_primary", nullable = false)
  private boolean primary = true;

  @Column(name = "pos_x", nullable = false)
  private double posX;

  @Column(name = "pos_y", nullable = false)
  private double posY;

  @Column(name = "pos_z", nullable = false)
  private double posZ;

  @Column(name = "facing_yaw", nullable = false)
  private double facingYaw;

  @Column(name = "trigger_radius", nullable = false)
  private double triggerRadius;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "target_scene_id")
  private Scene targetScene;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "target_spawn_point_id")
  private SpawnPoint targetSpawnPoint;
}
