package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.embeddable.BoundingBox3D;
import com.lingolife.backend.world.entity.embeddable.Vector3;
import com.lingolife.backend.world.enums.WorldEntityStatus;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Root 3D world/city definition storing coordinate convention, global bounds, and player spawn. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "worlds",
    uniqueConstraints = @UniqueConstraint(name = "uk_worlds_code", columnNames = "code"))
public class World extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int NAME_MAX_LENGTH = 150;
  private static final int COORD_MAX_LENGTH = 40;
  private static final int STATUS_MAX_LENGTH = 20;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @NotBlank
  @Size(max = COORD_MAX_LENGTH)
  @Column(name = "coordinate_system", nullable = false, length = COORD_MAX_LENGTH)
  private String coordinateSystem = "THREE_Y_UP_METERS";

  @NotNull
  @Embedded
  @AttributeOverride(name = "x", column = @Column(name = "spawn_x", nullable = false))
  @AttributeOverride(name = "y", column = @Column(name = "spawn_y", nullable = false))
  @AttributeOverride(name = "z", column = @Column(name = "spawn_z", nullable = false))
  private Vector3 defaultSpawn = Vector3.zero();

  @NotNull @Embedded private BoundingBox3D bounds = new BoundingBox3D(0, 0, 0, 0, 0, 0);

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = STATUS_MAX_LENGTH)
  private WorldEntityStatus status = WorldEntityStatus.ACTIVE;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private JsonNode metadata;

  public World(String code, String name, Vector3 defaultSpawn, BoundingBox3D bounds) {
    this.code = code;
    this.name = name;
    this.defaultSpawn = defaultSpawn;
    this.bounds = bounds;
  }

  @Override
  public String toString() {
    return "World[id=" + getId() + ", code=" + code + "]";
  }
}
