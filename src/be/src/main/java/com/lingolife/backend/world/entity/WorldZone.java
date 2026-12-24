package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.embeddable.Vector3;
import com.lingolife.backend.world.enums.WorldEntityStatus;
import jakarta.persistence.AttributeOverride;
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

/** Spatial district and chunk partition inside a {@link World} for lazy chunk loading. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "world_zones",
    uniqueConstraints = {
      @UniqueConstraint(name = "uk_world_zones_code", columnNames = "code"),
      @UniqueConstraint(
          name = "uk_world_zones_world_chunk",
          columnNames = {"world_id", "chunk_x", "chunk_z"})
    },
    indexes = @Index(name = "idx_world_zones_world_id", columnList = "world_id"))
public class WorldZone extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int NAME_MAX_LENGTH = 150;
  private static final int TYPE_MAX_LENGTH = 40;
  private static final int STATUS_MAX_LENGTH = 20;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "world_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_world_zones_world_id"))
  private World world;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @NotBlank
  @Size(max = TYPE_MAX_LENGTH)
  @Column(name = "zone_type", nullable = false, length = TYPE_MAX_LENGTH)
  private String zoneType = "DISTRICT";

  @Column(name = "chunk_x", nullable = false)
  private int chunkX;

  @Column(name = "chunk_z", nullable = false)
  private int chunkZ;

  @NotNull
  @Embedded
  @AttributeOverride(name = "x", column = @Column(name = "center_x", nullable = false))
  @AttributeOverride(name = "y", column = @Column(name = "center_y", nullable = false))
  @AttributeOverride(name = "z", column = @Column(name = "center_z", nullable = false))
  private Vector3 center = Vector3.zero();

  @Positive
  @Column(nullable = false)
  private double width;

  @Positive
  @Column(nullable = false)
  private double depth;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = STATUS_MAX_LENGTH)
  private WorldEntityStatus status = WorldEntityStatus.ACTIVE;

  public WorldZone(
      World world,
      String code,
      String name,
      int chunkX,
      int chunkZ,
      Vector3 center,
      double width,
      double depth) {
    this.world = world;
    this.code = code;
    this.name = name;
    this.chunkX = chunkX;
    this.chunkZ = chunkZ;
    this.center = center;
    this.width = width;
    this.depth = depth;
  }

  @Override
  public String toString() {
    return "WorldZone[id=" + getId() + ", code=" + code + ", chunk=" + chunkX + ":" + chunkZ + "]";
  }
}
