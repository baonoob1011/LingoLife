package com.lingolife.backend.interior.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.Scene;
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
    name = "scene_zones",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_scene_zones_scene_code",
          columnNames = {"scene_id", "code"}),
      @UniqueConstraint(
          name = "uk_scene_zones_id_scene",
          columnNames = {"id", "scene_id"})
    })
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class SceneZone extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "scene_id", nullable = false)
  private Scene scene;

  @Column(nullable = false, length = 80)
  private String code;

  @Column(nullable = false, length = 150)
  private String name;

  @Column(name = "zone_type", nullable = false, length = 40)
  private String zoneType;

  @Column(name = "is_restricted", nullable = false)
  private boolean restricted;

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
