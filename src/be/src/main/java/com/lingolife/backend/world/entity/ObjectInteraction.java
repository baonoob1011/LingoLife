package com.lingolife.backend.world.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Binds an {@link InteractionDefinition} to an {@link ObjectDefinition} (shared default) or an
 * {@link ObjectInstance} (instance override), optionally linking English learning scenarios and
 * vocabulary without duplicating learning content.
 */
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
    name = "object_interactions",
    indexes = {
      @Index(name = "idx_object_interactions_def_id", columnList = "object_definition_id"),
      @Index(name = "idx_object_interactions_inst_id", columnList = "object_instance_id"),
      @Index(name = "idx_object_interactions_action_id", columnList = "interaction_definition_id")
    })
@Check(
    name = "chk_object_interactions_has_target",
    constraints = "object_definition_id IS NOT NULL OR object_instance_id IS NOT NULL")
public class ObjectInteraction extends BaseEntity {
  private static final int LABEL_MAX_LENGTH = 150;
  private static final int VOCAB_MAX_LENGTH = 100;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(
      name = "object_definition_id",
      foreignKey = @ForeignKey(name = "fk_object_interactions_def_id"))
  private ObjectDefinition objectDefinition;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(
      name = "object_instance_id",
      foreignKey = @ForeignKey(name = "fk_object_interactions_inst_id"))
  private ObjectInstance objectInstance;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "interaction_definition_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_object_interactions_action_id"))
  private InteractionDefinition interactionDefinition;

  @Size(max = LABEL_MAX_LENGTH)
  @Column(name = "display_label_override", length = LABEL_MAX_LENGTH)
  private String displayLabelOverride;

  @Positive
  @Column(name = "interaction_radius")
  private Double interactionRadius;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private JsonNode conditions;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "config_override", columnDefinition = "jsonb")
  private JsonNode configOverride;

  /** Cross-module reference to {@code npc_learning_scenarios.id}. */
  @Column(name = "learning_scenario_id")
  private Long learningScenarioId;

  @Size(max = VOCAB_MAX_LENGTH)
  @Column(name = "vocabulary_key", length = VOCAB_MAX_LENGTH)
  private String vocabularyKey;

  @Min(0)
  @ColumnDefault("0")
  @Column(name = "xp_reward", nullable = false)
  private int xpReward;

  @ColumnDefault("true")
  @Column(name = "is_enabled", nullable = false)
  private boolean enabled = true;

  public ObjectInteraction(
      ObjectDefinition objectDefinition,
      ObjectInstance objectInstance,
      InteractionDefinition interactionDefinition,
      String displayLabelOverride,
      Double interactionRadius,
      Long learningScenarioId,
      String vocabularyKey,
      int xpReward) {
    this.objectDefinition = objectDefinition;
    this.objectInstance = objectInstance;
    this.interactionDefinition = interactionDefinition;
    this.displayLabelOverride = displayLabelOverride;
    this.interactionRadius = interactionRadius;
    this.learningScenarioId = learningScenarioId;
    this.vocabularyKey = vocabularyKey;
    this.xpReward = xpReward;
  }

  @Override
  public String toString() {
    return "ObjectInteraction[id=" + getId() + ", vocabularyKey=" + vocabularyKey + "]";
  }
}
