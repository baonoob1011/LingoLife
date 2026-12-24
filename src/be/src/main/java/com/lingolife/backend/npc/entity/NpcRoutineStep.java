package com.lingolife.backend.npc.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.npc.enums.NpcActivity;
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
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.Check;

/**
 * Single ordered step inside an {@link NpcRoutine}. Defines declarative waypoint, animation,
 * activity and duration metadata only; runtime execution belongs to the server/client engine.
 */
@Getter
@Setter
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_routine_steps",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_npc_routine_steps_routine_seq",
            columnNames = {"routine_id", "sequence_number"}),
    indexes = {
      @Index(name = "idx_npc_routine_steps_routine_id", columnList = "routine_id"),
      @Index(name = "idx_npc_routine_steps_waypoint_id", columnList = "waypoint_id"),
      @Index(name = "idx_npc_routine_steps_animation_id", columnList = "animation_id")
    })
@Check(name = "chk_npc_routine_steps_sequence", constraints = "sequence_number >= 1")
@Check(name = "chk_npc_routine_steps_duration", constraints = "duration_seconds > 0")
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

  public NpcRoutineStep(
      NpcRoutine routine,
      NpcWaypoint waypoint,
      NpcAnimation animation,
      NpcActivity activity,
      int sequenceNumber,
      int durationSeconds) {
    this.routine = routine;
    this.waypoint = waypoint;
    this.animation = animation;
    this.activity = activity;
    this.sequenceNumber = sequenceNumber;
    this.durationSeconds = durationSeconds;
  }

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
