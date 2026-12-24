package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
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

/** Multi-floor support for any {@link Building}. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "building_floors",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_building_floors_building_num",
            columnNames = {"building_id", "floor_number"}),
    indexes = @Index(name = "idx_building_floors_building_id", columnList = "building_id"))
public class BuildingFloor extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int NAME_MAX_LENGTH = 120;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "building_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_building_floors_building_id"))
  private Building building;

  @Column(name = "floor_number", nullable = false)
  private int floorNumber;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @Column(name = "elevation_y", nullable = false)
  private double elevationY;

  @Positive
  @Column(name = "ceiling_height", nullable = false)
  private double ceilingHeight = 4.0;

  public BuildingFloor(
      Building building,
      int floorNumber,
      String code,
      String name,
      double elevationY,
      double ceilingHeight) {
    this.building = building;
    this.floorNumber = floorNumber;
    this.code = code;
    this.name = name;
    this.elevationY = elevationY;
    this.ceilingHeight = ceilingHeight;
  }

  @Override
  public String toString() {
    return "BuildingFloor[id=" + getId() + ", code=" + code + ", floor=" + floorNumber + "]";
  }
}
