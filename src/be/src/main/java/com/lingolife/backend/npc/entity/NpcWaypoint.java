package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.npc.enums.WaypointType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;

/**
 * Named anchor point inside a building referenced by {@link NpcSchedule}. Pathfinding between
 * waypoints is handled by the runtime engine, not by this entity.
 */
@Getter
@Setter
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_waypoints",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_npc_waypoints_building_code",
            columnNames = {"building_id", "waypoint_code"}),
    indexes = @Index(name = "idx_npc_waypoints_building_id", columnList = "building_id"))
public class NpcWaypoint extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int NAME_MAX_LENGTH = 100;
  private static final int TYPE_MAX_LENGTH = 50;

  /** Cross-module identifier referencing the building in the world module. */
  @NotNull
  @Column(name = "building_id", nullable = false)
  private Long buildingId;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(name = "waypoint_code", nullable = false, length = CODE_MAX_LENGTH)
  private String waypointCode;

  @Size(max = NAME_MAX_LENGTH)
  @Column(name = "waypoint_name", length = NAME_MAX_LENGTH)
  private String waypointName;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "waypoint_type", nullable = false, length = TYPE_MAX_LENGTH)
  private WaypointType waypointType;

  @Column(name = "position_x", nullable = false)
  private double positionX;

  @Column(name = "position_y", nullable = false)
  private double positionY;

  @Column(name = "position_z", nullable = false)
  private double positionZ;

  @Column(name = "rotation_y")
  private Double rotationY;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  public NpcWaypoint(
      Long buildingId,
      String waypointCode,
      String waypointName,
      WaypointType waypointType,
      double positionX,
      double positionY,
      double positionZ,
      Double rotationY) {
    this.buildingId = buildingId;
    this.waypointCode = waypointCode;
    this.waypointName = waypointName;
    this.waypointType = waypointType;
    this.positionX = positionX;
    this.positionY = positionY;
    this.positionZ = positionZ;
    this.rotationY = rotationY;
  }

  @Override
  public String toString() {
    return "NpcWaypoint[id="
        + getId()
        + ", buildingId="
        + buildingId
        + ", waypointCode="
        + waypointCode
        + "]";
  }
}
