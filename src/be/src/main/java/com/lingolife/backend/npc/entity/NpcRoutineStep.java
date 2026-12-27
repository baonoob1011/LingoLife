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
    name = "npc_routine_steps",
    uniqueConstraints = @UniqueConstraint(columnNames = {"routine_id", "sequence_number"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class NpcRoutineStep extends BaseEntity {
  @Column(nullable = false, length = 30)
  private String activity;

  @Column(name = "duration_seconds", nullable = false)
  private int durationSeconds;

  @Column(name = "sequence_number", nullable = false)
  private int sequenceNumber;

  @Column(name = "waypoint_selector", length = 50)
  private String waypointSelector;

  @Column(name = "waypoint_tag", length = 80)
  private String waypointTag;

  @Column(name = "animation_id")
  private Long animationId;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "routine_id", nullable = false)
  private NpcRoutine routine;
}
