package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.world.entity.embeddable.Vector3;
import com.lingolife.backend.world.enums.TransitionType;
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
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Directed portal/transition moving the player from one {@link Scene} to another. */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "scene_transitions",
    uniqueConstraints = @UniqueConstraint(name = "uk_scene_transitions_code", columnNames = "code"),
    indexes = {
      @Index(name = "idx_scene_transitions_from_scene", columnList = "from_scene_id"),
      @Index(name = "idx_scene_transitions_to_scene", columnList = "to_scene_id")
    })
public class SceneTransition extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int TYPE_MAX_LENGTH = 24;
  private static final int PROMPT_MAX_LENGTH = 150;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "from_scene_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_scene_transitions_from_scene"))
  private Scene fromScene;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "to_scene_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_scene_transitions_to_scene"))
  private Scene toScene;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(
      name = "target_spawn_point_id",
      foreignKey = @ForeignKey(name = "fk_scene_transitions_target_spawn"))
  private SpawnPoint targetSpawnPoint;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(nullable = false, length = CODE_MAX_LENGTH)
  private String code;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "transition_type", nullable = false, length = TYPE_MAX_LENGTH)
  private TransitionType transitionType;

  @NotNull
  @Embedded
  @AttributeOverride(name = "x", column = @Column(name = "trigger_x", nullable = false))
  @AttributeOverride(name = "y", column = @Column(name = "trigger_y", nullable = false))
  @AttributeOverride(name = "z", column = @Column(name = "trigger_z", nullable = false))
  private Vector3 triggerPosition = Vector3.zero();

  @Positive
  @Column(name = "trigger_radius", nullable = false)
  private double triggerRadius = 1.25;

  @Size(max = PROMPT_MAX_LENGTH)
  @Column(name = "prompt_label", length = PROMPT_MAX_LENGTH)
  private String promptLabel;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private JsonNode conditions;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  public SceneTransition(
      Scene fromScene,
      Scene toScene,
      SpawnPoint targetSpawnPoint,
      String code,
      TransitionType transitionType,
      Vector3 triggerPosition,
      double triggerRadius,
      String promptLabel) {
    this.fromScene = fromScene;
    this.toScene = toScene;
    this.targetSpawnPoint = targetSpawnPoint;
    this.code = code;
    this.transitionType = transitionType;
    this.triggerPosition = triggerPosition;
    this.triggerRadius = triggerRadius;
    this.promptLabel = promptLabel;
  }

  @Override
  public String toString() {
    return "SceneTransition[id=" + getId() + ", code=" + code + "]";
  }
}
