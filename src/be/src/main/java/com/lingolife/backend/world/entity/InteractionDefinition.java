package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.enums.InteractionActionType;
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
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Reusable interaction template (e.g., OPEN, BUY, SIT, INSPECT, TALK) shared across objects. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "interaction_definitions",
    uniqueConstraints =
        @UniqueConstraint(name = "uk_interaction_definitions_code", columnNames = "code"))
public class InteractionDefinition extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 80;
  private static final int ACTION_MAX_LENGTH = 24;
  private static final int NAME_MAX_LENGTH = 120;
  private static final int KEY_MAX_LENGTH = 100;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "action_type", nullable = false, length = ACTION_MAX_LENGTH)
  private InteractionActionType actionType;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(name = "display_name", nullable = false, length = NAME_MAX_LENGTH)
  private String displayName;

  @Positive
  @Column(name = "default_radius", nullable = false)
  private double defaultRadius = 2.0;

  @Size(max = KEY_MAX_LENGTH)
  @Column(name = "animation_key", length = KEY_MAX_LENGTH)
  private String animationKey;

  @Size(max = KEY_MAX_LENGTH)
  @Column(name = "sound_key", length = KEY_MAX_LENGTH)
  private String soundKey;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "default_config", columnDefinition = "jsonb")
  private JsonNode defaultConfig;

  @ColumnDefault("true")
  @Column(name = "is_enabled", nullable = false)
  private boolean enabled = true;

  public InteractionDefinition(
      String code,
      InteractionActionType actionType,
      String displayName,
      double defaultRadius,
      String animationKey,
      String soundKey) {
    this.code = code;
    this.actionType = actionType;
    this.displayName = displayName;
    this.defaultRadius = defaultRadius;
    this.animationKey = animationKey;
    this.soundKey = soundKey;
  }

  @Override
  public String toString() {
    return "InteractionDefinition[id=" + getId() + ", code=" + code + "]";
  }
}
