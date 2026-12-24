package com.lingolife.backend.learning.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.learning.enums.LearningObjectiveType;
import jakarta.persistence.Column;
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
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

/** Ordered learning checkpoint belonging to an {@link NpcLearningScenario}. */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_learning_objectives",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_npc_learning_objectives_scenario_code",
          columnNames = {"scenario_id", "objective_code"}),
      @UniqueConstraint(
          name = "uk_npc_learning_objectives_scenario_seq",
          columnNames = {"scenario_id", "sequence_number"})
    },
    indexes = @Index(name = "idx_npc_learning_objectives_scenario_id", columnList = "scenario_id"))
@Check(name = "chk_npc_learning_objectives_seq", constraints = "sequence_number >= 1")
public class NpcLearningObjective extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int TYPE_MAX_LENGTH = 30;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "scenario_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_npc_learning_objectives_scenario_id"))
  private NpcLearningScenario scenario;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(name = "objective_code", nullable = false, length = CODE_MAX_LENGTH)
  private String objectiveCode;

  @NotBlank
  @Column(nullable = false, columnDefinition = "text")
  private String description;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "objective_type", nullable = false, length = TYPE_MAX_LENGTH)
  private LearningObjectiveType objectiveType;

  @ColumnDefault("true")
  @Column(name = "is_required", nullable = false)
  private boolean required = true;

  @Min(1)
  @Column(name = "sequence_number", nullable = false)
  private int sequenceNumber;

  public NpcLearningObjective(
      NpcLearningScenario scenario,
      String objectiveCode,
      String description,
      LearningObjectiveType objectiveType,
      boolean required,
      int sequenceNumber) {
    this.scenario = scenario;
    this.objectiveCode = objectiveCode;
    this.description = description;
    this.objectiveType = objectiveType;
    this.required = required;
    this.sequenceNumber = sequenceNumber;
  }

  public NpcLearningScenario getScenario() {
    return scenario;
  }

  public void setScenario(NpcLearningScenario scenario) {
    this.scenario = scenario;
  }

  public String getObjectiveCode() {
    return objectiveCode;
  }

  public void setObjectiveCode(String objectiveCode) {
    this.objectiveCode = objectiveCode;
  }

  public String getDescription() {
    return description;
  }

  public void setDescription(String description) {
    this.description = description;
  }

  public LearningObjectiveType getObjectiveType() {
    return objectiveType;
  }

  public void setObjectiveType(LearningObjectiveType objectiveType) {
    this.objectiveType = objectiveType;
  }

  public boolean isRequired() {
    return required;
  }

  public void setRequired(boolean required) {
    this.required = required;
  }

  public int getSequenceNumber() {
    return sequenceNumber;
  }

  public void setSequenceNumber(int sequenceNumber) {
    this.sequenceNumber = sequenceNumber;
  }

  @Override
  public String toString() {
    return "NpcLearningObjective[id="
        + getId()
        + ", objectiveCode="
        + objectiveCode
        + ", seq="
        + sequenceNumber
        + "]";
  }
}
