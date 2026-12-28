package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.interior.entity.ObjectDefinition;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.util.Map;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(
    name = "npc_actions",
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_npc_actions_id_role",
          columnNames = {"id", "role_id"}),
      @UniqueConstraint(
          name = "uk_npc_actions_role_code",
          columnNames = {"role_id", "action_code"})
    })
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class NpcAction extends BaseEntity {
  @Column(name = "action_code", nullable = false, length = 100)
  private String actionCode;

  @Column(name = "action_name", nullable = false, length = 100)
  private String actionName;

  @Column(columnDefinition = "text")
  private String description;

  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  @Column(nullable = false)
  private int priority;

  @Column(name = "requires_confirmation", nullable = false)
  private boolean requiresConfirmation;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "parameters_schema")
  private Map<String, Object> parametersSchema;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "role_id", nullable = false)
  private NpcRole role;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "target_definition_id")
  private ObjectDefinition targetDefinition;
}
