package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.enums.WorldStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "worlds")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class World extends BaseEntity {

  @Column(nullable = false, unique = true, length = 80)
  private String code;

  @Column(nullable = false, length = 150)
  private String name;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private WorldStatus status = WorldStatus.ACTIVE;

  @Builder.Default
  @Column(name = "coordinate_system", nullable = false, length = 40)
  private String coordinateSystem = "RIGHT_HANDED_Y_UP_METERS";

  @Column(name = "min_x", nullable = false)
  private double minX;

  @Column(name = "min_y", nullable = false)
  private double minY;

  @Column(name = "min_z", nullable = false)
  private double minZ;

  @Column(name = "max_x", nullable = false)
  private double maxX;

  @Column(name = "max_y", nullable = false)
  private double maxY;

  @Column(name = "max_z", nullable = false)
  private double maxZ;

  @Column(name = "spawn_x", nullable = false)
  private double spawnX;

  @Column(name = "spawn_y", nullable = false)
  private double spawnY;

  @Column(name = "spawn_z", nullable = false)
  private double spawnZ;

  @Builder.Default
  @Column(name = "day_cycle_duration_seconds")
  private Integer dayCycleDurationSeconds = 300;

  @Builder.Default
  @Column(name = "day_cycle_epoch_ms")
  private Long dayCycleEpochMs = 0L;
}
