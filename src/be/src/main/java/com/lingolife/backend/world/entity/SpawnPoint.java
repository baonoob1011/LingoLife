package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.enums.SpawnType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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

@Entity
@Table(
    name = "spawn_points",
    uniqueConstraints = @UniqueConstraint(columnNames = {"id", "scene_id"}))
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class SpawnPoint extends BaseEntity {

  @Column(nullable = false, length = 80)
  private String code;

  @Enumerated(EnumType.STRING)
  @Column(name = "spawn_type", nullable = false, length = 24)
  private SpawnType spawnType;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "scene_id", nullable = false)
  private Scene scene;

  @Column(name = "pos_x", nullable = false)
  private double posX;

  @Column(name = "pos_y", nullable = false)
  private double posY;

  @Column(name = "pos_z", nullable = false)
  private double posZ;

  @Builder.Default
  @Column(name = "rot_x", nullable = false)
  private double rotX = 0.0;

  @Builder.Default
  @Column(name = "rot_y", nullable = false)
  private double rotY = 0.0;

  @Builder.Default
  @Column(name = "rot_z", nullable = false)
  private double rotZ = 0.0;

  @Builder.Default
  @Column(name = "scale_x", nullable = false)
  private double scaleX = 1.0;

  @Builder.Default
  @Column(name = "scale_y", nullable = false)
  private double scaleY = 1.0;

  @Builder.Default
  @Column(name = "scale_z", nullable = false)
  private double scaleZ = 1.0;
}
