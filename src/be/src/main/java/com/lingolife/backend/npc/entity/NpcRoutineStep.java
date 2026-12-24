package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.npc.enums.NpcActivity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Single ordered step inside an {@link NpcRoutine}. Defines declarative waypoint, animation,
 * activity and duration metadata only; runtime execution belongs to the server/client engine.
 */
@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table
public class NpcRoutineStep extends BaseEntity {
  private static final int ACTIVITY_MAX_LENGTH = 30;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "routine_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_npc_routine_steps_routine_id"))
  private NpcRoutine routine;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(
      name = "waypoint_id",
      foreignKey = @ForeignKey(name = "fk_npc_routine_steps_waypoint_id"))
  private NpcWaypoint waypoint;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(
      name = "animation_id",
      foreignKey = @ForeignKey(name = "fk_npc_routine_steps_animation_id"))
  private NpcAnimation animation;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = ACTIVITY_MAX_LENGTH)
  private NpcActivity activity;

  @Min(1)
  @Column(name = "sequence_number", nullable = false)
  private int sequenceNumber;

  @Min(1)
  @Column(name = "duration_seconds", nullable = false)
  private int durationSeconds;

  @Override
  public String toString() {
    return "NpcRoutineStep[id="
        + getId()
        + ", seq="
        + sequenceNumber
        + ", activity="
        + activity
        + "]";
  }
}
