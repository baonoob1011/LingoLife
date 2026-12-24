package com.lingolife.backend.npc.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.npc.enums.BehaviorTriggerType;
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
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Data-driven reactive behavior rule configured per {@link NpcRole} (for example greeting, serving,
 * cleaning, or restocking). Runtime evaluation and cooldown tracking belong to the server engine,
 * not to this entity.
 */
@Getter
@Setter
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_behaviors",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_npc_behaviors_role_code",
            columnNames = {"role_id", "behavior_code"}),
    indexes = @Index(name = "idx_npc_behaviors_role_id", columnList = "role_id"))
@Check(name = "chk_npc_behaviors_priority", constraints = "priority >= 0")
@Check(name = "chk_npc_behaviors_cooldown", constraints = "cooldown_seconds >= 0")
public class NpcBehavior extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int NAME_MAX_LENGTH = 100;
  private static final int TRIGGER_MAX_LENGTH = 40;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "role_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_npc_behaviors_role_id"))
  private NpcRole role;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(name = "behavior_code", nullable = false, length = CODE_MAX_LENGTH)
  private String behaviorCode;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(name = "behavior_name", nullable = false, length = NAME_MAX_LENGTH)
  private String behaviorName;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "trigger_type", nullable = false, length = TRIGGER_MAX_LENGTH)
  private BehaviorTriggerType triggerType;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private JsonNode conditions;

  @Min(0)
  @ColumnDefault("0")
  @Column(nullable = false)
  private int priority;

  @Min(0)
  @ColumnDefault("0")
  @Column(name = "cooldown_seconds", nullable = false)
  private int cooldownSeconds;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  public NpcBehavior(
      NpcRole role,
      String behaviorCode,
      String behaviorName,
      BehaviorTriggerType triggerType,
      JsonNode conditions,
      int priority,
      int cooldownSeconds) {
    this.role = role;
    this.behaviorCode = behaviorCode;
    this.behaviorName = behaviorName;
    this.triggerType = triggerType;
    this.conditions = conditions;
    this.priority = priority;
    this.cooldownSeconds = cooldownSeconds;
  }

  @Override
  public String toString() {
    return "NpcBehavior[id=" + getId() + ", behaviorCode=" + behaviorCode + "]";
  }
}
