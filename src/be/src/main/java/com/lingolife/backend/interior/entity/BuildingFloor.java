package com.lingolife.backend.interior.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.Building;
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
    name = "building_floors",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_building_floors_building_num",
          columnNames = {"building_id", "floor_number"}),
      @UniqueConstraint(
          name = "uk_building_floors_building_code",
          columnNames = {"building_id", "code"}),
      @UniqueConstraint(
          name = "uk_building_floors_id_building",
          columnNames = {"id", "building_id"})
    })
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class BuildingFloor extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "building_id", nullable = false)
  private Building building;

  @Column(nullable = false, length = 80)
  private String code;

  @Column(nullable = false, length = 120)
  private String name;

  @Column(name = "floor_number", nullable = false)
  private int floorNumber;

  @Column(name = "elevation_y", nullable = false)
  private double elevationY;

  @Column(name = "ceiling_height", nullable = false)
  private double ceilingHeight;
}
