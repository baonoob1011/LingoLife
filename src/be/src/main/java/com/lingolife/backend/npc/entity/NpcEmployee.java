package com.lingolife.backend.npc.entity;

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
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

/**
 * Persistent definition of an NPC employee assigned to a building and role.
 *
 * <p>Spawn coordinates ({@code spawnX}, {@code spawnY}, {@code spawnZ}, {@code rotationY}) store
 * only the initial placement; realtime movement and position belong exclusively to the server
 * runtime and must never be persisted per tick.
 */
@Getter
@Setter
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_employees",
    uniqueConstraints =
        @UniqueConstraint(name = "uk_npc_employees_npc_code", columnNames = "npc_code"),
    indexes = {
      @Index(name = "idx_npc_employees_building_id", columnList = "building_id"),
      @Index(name = "idx_npc_employees_role_id", columnList = "role_id")
    })
@Check(name = "chk_npc_employees_interaction_radius", constraints = "interaction_radius > 0")
public class NpcEmployee extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int NAME_MAX_LENGTH = 100;
  private static final int MODEL_KEY_MAX_LENGTH = 255;
  private static final int VOICE_KEY_MAX_LENGTH = 100;
  private static final int LANGUAGE_MAX_LENGTH = 10;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(name = "npc_code", nullable = false, length = CODE_MAX_LENGTH)
  private String npcCode;

  /** Cross-module identifier referencing the building in the world module. */
  @NotNull
  @Column(name = "building_id", nullable = false)
  private Long buildingId;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "role_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_npc_employees_role_id"))
  private NpcRole role;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(nullable = false, length = NAME_MAX_LENGTH)
  private String name;

  @Column(columnDefinition = "text")
  private String description;

  @Column(columnDefinition = "text")
  private String personality;

  @Column(columnDefinition = "text")
  private String backstory;

  @NotBlank
  @Size(max = MODEL_KEY_MAX_LENGTH)
  @Column(name = "model_key", nullable = false, length = MODEL_KEY_MAX_LENGTH)
  private String modelKey;

  @Size(max = VOICE_KEY_MAX_LENGTH)
  @Column(name = "voice_key", length = VOICE_KEY_MAX_LENGTH)
  private String voiceKey;

  @NotBlank
  @Size(max = LANGUAGE_MAX_LENGTH)
  @Column(nullable = false, length = LANGUAGE_MAX_LENGTH)
  private String language;

  @Column(name = "spawn_x", nullable = false)
  private double spawnX;

  @Column(name = "spawn_y", nullable = false)
  private double spawnY;

  @Column(name = "spawn_z", nullable = false)
  private double spawnZ;

  @ColumnDefault("0")
  @Column(name = "rotation_y", nullable = false)
  private double rotationY;

  @Positive
  @Column(name = "interaction_radius", nullable = false)
  private float interactionRadius;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  public NpcEmployee(
      String npcCode,
      Long buildingId,
      NpcRole role,
      String name,
      String modelKey,
      String language,
      double spawnX,
      double spawnY,
      double spawnZ,
      double rotationY,
      float interactionRadius) {
    this.npcCode = npcCode;
    this.buildingId = buildingId;
    this.role = role;
    this.name = name;
    this.modelKey = modelKey;
    this.language = language;
    this.spawnX = spawnX;
    this.spawnY = spawnY;
    this.spawnZ = spawnZ;
    this.rotationY = rotationY;
    this.interactionRadius = interactionRadius;
  }

  @Override
  public String toString() {
    return "NpcEmployee[id=" + getId() + ", npcCode=" + npcCode + "]";
  }
}
