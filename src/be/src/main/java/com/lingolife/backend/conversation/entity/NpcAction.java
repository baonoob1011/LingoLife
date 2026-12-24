package com.lingolife.backend.conversation.entity;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Data-driven action metadata allowed for a given NPC role.
 *
 * <p>This entity defines only the declarative contract and JSON parameter schema. Action dispatch
 * belongs to an explicit allowlisted handler registry in the service layer; AI-generated action
 * codes must never invoke arbitrary Java methods or SQL.
 */
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_actions",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_npc_actions_role_code",
            columnNames = {"role_id", "action_code"}),
    indexes = @Index(name = "idx_npc_actions_role_id", columnList = "role_id"))
public class NpcAction extends BaseEntity {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int NAME_MAX_LENGTH = 100;

  /** Cross-module identifier referencing {@code npc_roles.id}. */
  @NotNull
  @Column(name = "role_id", nullable = false)
  private Long roleId;

  @NotBlank
  @Size(max = CODE_MAX_LENGTH)
  @Column(name = "action_code", nullable = false, length = CODE_MAX_LENGTH)
  private String actionCode;

  @NotBlank
  @Size(max = NAME_MAX_LENGTH)
  @Column(name = "action_name", nullable = false, length = NAME_MAX_LENGTH)
  private String actionName;

  @Column(columnDefinition = "text")
  private String description;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "parameters_schema", columnDefinition = "jsonb")
  private JsonNode parametersSchema;

  @ColumnDefault("false")
  @Column(name = "requires_confirmation", nullable = false)
  private boolean requiresConfirmation;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  public NpcAction(
      Long roleId,
      String actionCode,
      String actionName,
      String description,
      JsonNode parametersSchema) {
    this.roleId = roleId;
    this.actionCode = actionCode;
    this.actionName = actionName;
    this.description = description;
    this.parametersSchema = parametersSchema;
  }

  public Long getRoleId() {
    return roleId;
  }

  public void setRoleId(Long roleId) {
    this.roleId = roleId;
  }

  public String getActionCode() {
    return actionCode;
  }

  public void setActionCode(String actionCode) {
    this.actionCode = actionCode;
  }

  public String getActionName() {
    return actionName;
  }

  public void setActionName(String actionName) {
    this.actionName = actionName;
  }

  public String getDescription() {
    return description;
  }

  public void setDescription(String description) {
    this.description = description;
  }

  public JsonNode getParametersSchema() {
    return parametersSchema;
  }

  public void setParametersSchema(JsonNode parametersSchema) {
    this.parametersSchema = parametersSchema;
  }

  public boolean isRequiresConfirmation() {
    return requiresConfirmation;
  }

  public void setRequiresConfirmation(boolean requiresConfirmation) {
    this.requiresConfirmation = requiresConfirmation;
  }

  public boolean isActive() {
    return active;
  }

  public void setActive(boolean active) {
    this.active = active;
  }

  @Override
  public String toString() {
    return "NpcAction[id=" + getId() + ", roleId=" + roleId + ", actionCode=" + actionCode + "]";
  }
}
