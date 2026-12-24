package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.npc.enums.AnimationType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
 * Reusable animation clip metadata referenced by {@link NpcRoutineStep}. Stores asset metadata
 * only; playback and frame interpolation belong to the 3D client/runtime.
 */
@Getter
@Setter
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_animations",
    uniqueConstraints =
        @UniqueConstraint(name = "uk_npc_animations_code", columnNames = "animation_code"))
@Check(
    name = "chk_npc_animations_duration",
    constraints = "duration_seconds IS NULL OR duration_seconds > 0")
public class NpcAnimation extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int NAME_MAX_LENGTH = 100;
  private static final int ASSET_KEY_MAX_LENGTH = 255;
  private static final int TYPE_MAX_LENGTH = 30;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(name = "animation_code", nullable = false, length = CODE_MAX_LENGTH)
  private String animationCode;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(name = "animation_name", nullable = false, length = NAME_MAX_LENGTH)
  private String animationName;

  @NotBlank
  @Size(max = ASSET_KEY_MAX_LENGTH)
  @Column(name = "asset_key", nullable = false, length = ASSET_KEY_MAX_LENGTH)
  private String assetKey;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "animation_type", nullable = false, length = TYPE_MAX_LENGTH)
  private AnimationType animationType;

  @Positive
  @Column(name = "duration_seconds")
  private Double durationSeconds;

  @ColumnDefault("false")
  @Column(name = "is_loop", nullable = false)
  private boolean loop;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  public NpcAnimation(
      String animationCode,
      String animationName,
      String assetKey,
      AnimationType animationType,
      Double durationSeconds,
      boolean loop) {
    this.animationCode = animationCode;
    this.animationName = animationName;
    this.assetKey = assetKey;
    this.animationType = animationType;
    this.durationSeconds = durationSeconds;
    this.loop = loop;
  }

  @Override
  public String toString() {
    return "NpcAnimation[id=" + getId() + ", animationCode=" + animationCode + "]";
  }
}
