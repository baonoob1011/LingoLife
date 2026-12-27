package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.Building;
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
    name = "npc_waypoints",
    uniqueConstraints = {
      @UniqueConstraint(columnNames = {"id", "scene_id"}),
      @UniqueConstraint(columnNames = {"scene_id", "waypoint_code"})
    })
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class NpcWaypoint extends BaseEntity {
  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "scene_id", nullable = false)
  private Scene scene;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "building_id")
  private Building building;

  @Column(name = "position_x", nullable = false)
  private double positionX;

  @Column(name = "position_y", nullable = false)
  private double positionY;

  @Column(name = "position_z", nullable = false)
  private double positionZ;

  @Column(name = "rotation_y", nullable = false)
  private double rotationY;

  @Column(nullable = false)
  private int priority;

  @Column(name = "waypoint_code", nullable = false, length = 100)
  private String waypointCode;

  @Column(name = "waypoint_name", length = 100)
  private String waypointName;

  @Column(name = "waypoint_type", nullable = false, length = 50)
  private String waypointType;
}
