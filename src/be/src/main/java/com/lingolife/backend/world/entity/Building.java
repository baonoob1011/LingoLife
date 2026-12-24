package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.embeddable.Transform3D;
import com.lingolife.backend.world.enums.WorldEntityStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
import org.hibernate.annotations.Check;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Data-driven city building placed inside a {@link World} and {@link WorldZone}. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "buildings",
    uniqueConstraints = @UniqueConstraint(name = "uk_buildings_code", columnNames = "code"),
    indexes = {
      @Index(name = "idx_buildings_world_id", columnList = "world_id"),
      @Index(name = "idx_buildings_zone_id", columnList = "zone_id"),
      @Index(name = "idx_buildings_type_id", columnList = "building_type_id")
    })
@Check(name = "chk_buildings_facing_side", constraints = "facing_side IN (-1, 1)")
public class Building extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int NAME_MAX_LENGTH = 150;
  private static final int STATUS_MAX_LENGTH = 20;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "world_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_buildings_world_id"))
  private World world;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "zone_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_buildings_zone_id"))
  private WorldZone zone;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "building_type_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_buildings_type_id"))
  private BuildingType buildingType;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(
      name = "exterior_asset_id",
      foreignKey = @ForeignKey(name = "fk_buildings_exterior_asset_id"))
  private Asset exteriorAsset;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(name = "display_name", nullable = false, length = NAME_MAX_LENGTH)
  private String displayName;

  @NotNull @Embedded private Transform3D transform = new Transform3D();

  /** Street side orientation: -1 faces +Z (South), +1 faces -Z (North). */
  @Column(name = "facing_side", nullable = false)
  private int facingSide = -1;

  @Positive
  @Column(nullable = false)
  private double width;

  @Column private Double height;

  @Positive
  @Column(nullable = false)
  private double depth;

  @Column(name = "footprint_rear_z", nullable = false)
  private double footprintRearZ;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = STATUS_MAX_LENGTH)
  private WorldEntityStatus status = WorldEntityStatus.ACTIVE;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private JsonNode metadata;

  public Building(
      World world,
      WorldZone zone,
      BuildingType buildingType,
      Asset exteriorAsset,
      String code,
      String displayName,
      Transform3D transform,
      int facingSide,
      double width,
      Double height,
      double depth,
      double footprintRearZ) {
    this.world = world;
    this.zone = zone;
    this.buildingType = buildingType;
    this.exteriorAsset = exteriorAsset;
    this.code = code;
    this.displayName = displayName;
    this.transform = transform;
    this.facingSide = facingSide;
    this.width = width;
    this.height = height;
    this.depth = depth;
    this.footprintRearZ = footprintRearZ;
  }

  @Override
  public String toString() {
    return "Building[id=" + getId() + ", code=" + code + "]";
  }
}
