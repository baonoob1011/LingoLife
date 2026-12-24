package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;

/**
 * Data-driven role definition shared by one or more {@link NpcEmployee} records. Roles are
 * configured in the database rather than hardcoded in service logic.
 */
@Getter
@Setter
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_roles",
    uniqueConstraints =
        @UniqueConstraint(name = "uk_npc_roles_role_code", columnNames = "role_code"))
public class NpcRole extends BaseEntity {
  private static final int ROLE_CODE_MAX_LENGTH = 50;
  private static final int ROLE_NAME_MAX_LENGTH = 100;

  @NotBlank
  @Size(max = ROLE_CODE_MAX_LENGTH)
  @Column(name = "role_code", nullable = false, length = ROLE_CODE_MAX_LENGTH)
  private String roleCode;

  @NotBlank
  @Size(max = ROLE_NAME_MAX_LENGTH)
  @Column(name = "role_name", nullable = false, length = ROLE_NAME_MAX_LENGTH)
  private String roleName;

  @Column(columnDefinition = "text")
  private String description;

  @NotBlank
  @Column(name = "system_prompt", nullable = false, columnDefinition = "text")
  private String systemPrompt;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  public NpcRole(String roleCode, String roleName, String description, String systemPrompt) {
    this.roleCode = roleCode;
    this.roleName = roleName;
    this.description = description;
    this.systemPrompt = systemPrompt;
  }

  @Override
  public String toString() {
    return "NpcRole[id=" + getId() + ", roleCode=" + roleCode + "]";
  }
}
