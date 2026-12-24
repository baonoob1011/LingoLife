package com.lingolife.backend.learning.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.learning.enums.LearningDifficulty;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.hibernate.annotations.ColumnDefault;

/**
 * Reusable English learning scenario scoped to an NPC role and optionally a specific building.
 * Supports all Wave 1+ businesses through database configuration without per-shop entity classes.
 */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_learning_scenarios",
    uniqueConstraints =
        @UniqueConstraint(name = "uk_npc_learning_scenarios_code", columnNames = "scenario_code"),
    indexes = {
      @Index(name = "idx_npc_learning_scenarios_role_id", columnList = "role_id"),
      @Index(name = "idx_npc_learning_scenarios_building_id", columnList = "building_id"),
      @Index(name = "idx_npc_learning_scenarios_level", columnList = "english_level")
    })
public class NpcLearningScenario extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int TITLE_MAX_LENGTH = 150;
  private static final int LEVEL_MAX_LENGTH = 8;
  private static final int DIFFICULTY_MAX_LENGTH = 30;

  /** Cross-module identifier referencing {@code npc_roles.id}. */
  @NotNull
  @Column(name = "role_id", nullable = false)
  private Long roleId;

  /** Optional cross-module identifier referencing the building in the world module. */
  @Column(name = "building_id")
  private Long buildingId;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(name = "scenario_code", nullable = false, length = CODE_MAX_LENGTH)
  private String scenarioCode;

  @NotBlank
  @Size(max = TITLE_MAX_LENGTH)
  @Column(nullable = false, length = TITLE_MAX_LENGTH)
  private String title;

  @Column(columnDefinition = "text")
  private String description;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "english_level", nullable = false, length = LEVEL_MAX_LENGTH)
  private EnglishLevel englishLevel;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = DIFFICULTY_MAX_LENGTH)
  private LearningDifficulty difficulty;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  public NpcLearningScenario(
      Long roleId,
      Long buildingId,
      String scenarioCode,
      String title,
      String description,
      EnglishLevel englishLevel,
      LearningDifficulty difficulty) {
    this.roleId = roleId;
    this.buildingId = buildingId;
    this.scenarioCode = scenarioCode;
    this.title = title;
    this.description = description;
    this.englishLevel = englishLevel;
    this.difficulty = difficulty;
  }

  public Long getRoleId() {
    return roleId;
  }

  public void setRoleId(Long roleId) {
    this.roleId = roleId;
  }

  public Long getBuildingId() {
    return buildingId;
  }

  public void setBuildingId(Long buildingId) {
    this.buildingId = buildingId;
  }

  public String getScenarioCode() {
    return scenarioCode;
  }

  public void setScenarioCode(String scenarioCode) {
    this.scenarioCode = scenarioCode;
  }

  public String getTitle() {
    return title;
  }

  public void setTitle(String title) {
    this.title = title;
  }

  public String getDescription() {
    return description;
  }

  public void setDescription(String description) {
    this.description = description;
  }

  public EnglishLevel getEnglishLevel() {
    return englishLevel;
  }

  public void setEnglishLevel(EnglishLevel englishLevel) {
    this.englishLevel = englishLevel;
  }

  public LearningDifficulty getDifficulty() {
    return difficulty;
  }

  public void setDifficulty(LearningDifficulty difficulty) {
    this.difficulty = difficulty;
  }

  public boolean isActive() {
    return active;
  }

  public void setActive(boolean active) {
    this.active = active;
  }

  @Override
  public String toString() {
    return "NpcLearningScenario[id=" + getId() + ", scenarioCode=" + scenarioCode + "]";
  }
}
