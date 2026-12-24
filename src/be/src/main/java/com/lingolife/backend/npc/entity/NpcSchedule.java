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
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.DayOfWeek;
import java.time.LocalTime;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.ColumnDefault;

/**
 * Recurring weekly schedule block for an {@link NpcEmployee}.
 *
 * <p><strong>Overnight schedule policy:</strong> Every row represents a strictly intra-day window
 * ({@code start_time < end_time}) within a single {@link DayOfWeek}. Overnight shifts (for example
 * 22:00–06:00) must be split by the service layer into two entries: {@code 22:00–23:59:59} on day
 * {@code D} and {@code 00:00–06:00} on day {@code D.plus(1)}.
 *
 * <p><strong>Timezone convention:</strong> {@code startTime} and {@code endTime} are wall-clock
 * times evaluated in the server's configured in-game world timezone (default UTC), independent of
 * individual player client timezones so all 20 concurrent players observe synchronized NPC shifts.
 *
 * <p><strong>Service-layer overlap validation:</strong> Before creating or updating an active
 * schedule block for {@code (npc, dayOfWeek)}, the service layer must reject any overlapping active
 * interval where {@code existing.startTime < candidate.endTime && candidate.startTime <
 * existing.endTime} (half-open intervals {@code [startTime, endTime)} allow back-to-back shifts).
 */
@Getter
@Setter
@lombok.NoArgsConstructor(access = lombok.AccessLevel.PROTECTED)
@Entity
@Table(
    name = "npc_schedules",
    indexes = {
      @Index(
          name = "idx_npc_schedules_npc_day_start",
          columnList = "npc_id, day_of_week, start_time"),
      @Index(name = "idx_npc_schedules_waypoint_id", columnList = "waypoint_id"),
      @Index(name = "idx_npc_schedules_routine_id", columnList = "routine_id")
    })
@Check(name = "chk_npc_schedules_time_window", constraints = "start_time < end_time")
public class NpcSchedule extends BaseEntity {
  private static final int DAY_MAX_LENGTH = 16;
  private static final int ACTIVITY_MAX_LENGTH = 30;
  private static final int ANIMATION_KEY_MAX_LENGTH = 100;

  @NotNull
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "npc_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_npc_schedules_npc_id"))
  private NpcEmployee npc;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "waypoint_id", foreignKey = @ForeignKey(name = "fk_npc_schedules_waypoint_id"))
  private NpcWaypoint waypoint;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "routine_id", foreignKey = @ForeignKey(name = "fk_npc_schedules_routine_id"))
  private NpcRoutine routine;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(name = "day_of_week", nullable = false, length = DAY_MAX_LENGTH)
  private DayOfWeek dayOfWeek;

  @NotNull
  @Column(name = "start_time", nullable = false)
  private LocalTime startTime;

  @NotNull
  @Column(name = "end_time", nullable = false)
  private LocalTime endTime;

  @NotNull
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = ACTIVITY_MAX_LENGTH)
  private NpcActivity activity;

  @Size(max = ANIMATION_KEY_MAX_LENGTH)
  @Column(name = "animation_key", length = ANIMATION_KEY_MAX_LENGTH)
  private String animationKey;

  @ColumnDefault("true")
  @Column(name = "is_active", nullable = false)
  private boolean active = true;

  public NpcSchedule(
      NpcEmployee npc,
      NpcWaypoint waypoint,
      DayOfWeek dayOfWeek,
      LocalTime startTime,
      LocalTime endTime,
      NpcActivity activity,
      String animationKey) {
    this.npc = npc;
    this.waypoint = waypoint;
    this.dayOfWeek = dayOfWeek;
    this.startTime = startTime;
    this.endTime = endTime;
    this.activity = activity;
    this.animationKey = animationKey;
  }

  @Override
  public String toString() {
    return "NpcSchedule[id="
        + getId()
        + ", dayOfWeek="
        + dayOfWeek
        + ", startTime="
        + startTime
        + ", endTime="
        + endTime
        + "]";
  }
}
