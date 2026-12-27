package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "npc_routines",
    uniqueConstraints = {
      @UniqueConstraint(columnNames = {"id", "role_id"}),
      @UniqueConstraint(columnNames = {"role_id", "routine_code"})
    })
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class NpcRoutine extends BaseEntity {
  @Builder.Default
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  @Column(columnDefinition = "text")
  private String description;

  @Column(name = "routine_code", nullable = false, length = 100)
  private String routineCode;

  @Column(name = "routine_name", nullable = false, length = 100)
  private String routineName;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "role_id", nullable = false)
  private NpcRole role;
}
