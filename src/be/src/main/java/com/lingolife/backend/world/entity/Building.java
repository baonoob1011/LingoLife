package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.enums.WorldStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "buildings")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Building extends BaseEntity {
  @Column(nullable = false, unique = true, length = 80)
  private String code;

  @Column(name = "display_name", nullable = false, length = 150)
  private String displayName;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "building_type_id", nullable = false)
  private BuildingType buildingType;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "world_id", nullable = false)
  private World world;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "zone_id", nullable = false)
  private WorldZone zone;

  @Column(name = "exterior_asset_id")
  private Long exteriorAssetId;

  @Builder.Default
  @OneToMany(mappedBy = "building")
  private List<BuildingEntrance> entrances = new ArrayList<>();

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private WorldStatus status = WorldStatus.ACTIVE;

  @Column(name = "pos_x", nullable = false)
  private double posX;

  @Column(name = "pos_y", nullable = false)
  private double posY;

  @Column(name = "pos_z", nullable = false)
  private double posZ;

  @Column(name = "rot_x", nullable = false)
  private double rotX;

  @Column(name = "rot_y", nullable = false)
  private double rotY;

  @Column(name = "rot_z", nullable = false)
  private double rotZ;

  @Column(name = "scale_x", nullable = false)
  private double scaleX;

  @Column(name = "scale_y", nullable = false)
  private double scaleY;

  @Column(name = "scale_z", nullable = false)
  private double scaleZ;

  @Column(nullable = false)
  private double width;

  @Column(nullable = false)
  private double depth;

  @Column private Double height;

  @Column(name = "facing_side", nullable = false)
  private int facingSide;

  @Column(name = "footprint_rear_z", nullable = false)
  private double footprintRearZ;
}
