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
import org.hibernate.annotations.ColumnDefault;

@Entity
@Table(
    name = "world_vehicles",
    uniqueConstraints = @UniqueConstraint(columnNames = {"world_id", "vehicle_code"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class WorldVehicle extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "world_id", nullable = false)
  private World world;

  @Column(name = "vehicle_code", nullable = false, length = 64)
  private String vehicleCode;

  @Column(nullable = false, length = 32)
  private String kind;

  @Builder.Default
  @Column(name = "is_player_taxi", nullable = false)
  private boolean playerTaxi = false;

  @Column(name = "spawn_x", nullable = false)
  private double spawnX;

  @Column(name = "spawn_z", nullable = false)
  private double spawnZ;

  @Column(name = "spawn_yaw", nullable = false)
  private double spawnYaw;

  @Column(name = "current_x")
  private Double currentX;

  @Column(name = "current_z")
  private Double currentZ;

  @Column(name = "current_yaw")
  private Double currentYaw;

  @Builder.Default
  @Column(name = "sort_order", nullable = false)
  private int sortOrder = 0;

  @Builder.Default
  @Column(name = "scheduled_passenger_count", nullable = false)
  @ColumnDefault("0")
  private int scheduledPassengerCount = 0;

  @Builder.Default
  @Column(nullable = false)
  private boolean active = true;
}
