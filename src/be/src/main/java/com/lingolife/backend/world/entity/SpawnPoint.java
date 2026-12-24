package com.lingolife.backend.world.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.embeddable.Transform3D;
import com.lingolife.backend.world.enums.SpawnType;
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
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Named player, NPC, talk, or vehicle spawn anchor inside a {@link Scene}. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "spawn_points",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_spawn_points_scene_code",
            columnNames = {"scene_id", "code"}),
    indexes = @Index(name = "idx_spawn_points_scene_id", columnList = "scene_id"))
public class SpawnPoint extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int TYPE_MAX_LENGTH = 24;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "scene_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_spawn_points_scene_id"))
  private Scene scene;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "spawn_type", nullable = false, length = TYPE_MAX_LENGTH)
  private SpawnType spawnType;

  @NotNull @Embedded private Transform3D transform = new Transform3D();

  public SpawnPoint(Scene scene, String code, SpawnType spawnType, Transform3D transform) {
    this.scene = scene;
    this.code = code;
    this.spawnType = spawnType;
    this.transform = transform;
  }

  @Override
  public String toString() {
    return "SpawnPoint[id=" + getId() + ", code=" + code + ", type=" + spawnType + "]";
  }
}
