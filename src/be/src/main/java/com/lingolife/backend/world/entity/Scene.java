package com.lingolife.backend.world.entity;

import com.lingolife.backend.asset.entity.Asset;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.enums.SceneType;
import com.lingolife.backend.world.enums.WorldStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "scenes")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Scene extends BaseEntity {

  @Column(nullable = false, unique = true, length = 80)
  private String code;

  @Column(nullable = false, length = 150)
  private String name;

  @Enumerated(EnumType.STRING)
  @Column(name = "scene_type", nullable = false, length = 24)
  private SceneType sceneType;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private WorldStatus status = WorldStatus.ACTIVE;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "world_id", nullable = false)
  private World world;

  @Column(name = "building_id")
  private Long buildingId;

  @Column(name = "floor_id")
  private Long floorId;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "shell_asset_id")
  private Asset shellAsset;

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
}
