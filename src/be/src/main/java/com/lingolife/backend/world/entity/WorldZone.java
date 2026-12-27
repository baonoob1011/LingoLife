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
    name = "world_zones",
    uniqueConstraints = @UniqueConstraint(columnNames = {"world_id", "chunk_x", "chunk_z"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class WorldZone extends BaseEntity {
  @Column(nullable = false, unique = true, length = 80)
  private String code;

  @Column(nullable = false, length = 150)
  private String name;

  @Column(name = "zone_type", nullable = false, length = 40)
  private String zoneType;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private WorldStatus status = WorldStatus.ACTIVE;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "world_id", nullable = false)
  private World world;

  @Column(name = "chunk_x", nullable = false)
  private int chunkX;

  @Column(name = "chunk_z", nullable = false)
  private int chunkZ;

  @Column(name = "center_x", nullable = false)
  private double centerX;

  @Column(name = "center_y", nullable = false)
  private double centerY;

  @Column(name = "center_z", nullable = false)
  private double centerZ;

  @Column(nullable = false)
  private double width;

  @Column(nullable = false)
  private double depth;
}
