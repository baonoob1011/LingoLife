package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "npc_roles")
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class NpcRole extends BaseEntity {

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  @Column(columnDefinition = "text")
  private String description;

  @Column(name = "role_code", nullable = false, unique = true, length = 50)
  private String roleCode;

  @Column(name = "role_name", nullable = false, length = 100)
  private String roleName;

  @Column(name = "system_prompt", nullable = false, columnDefinition = "text")
  private String systemPrompt;
}
