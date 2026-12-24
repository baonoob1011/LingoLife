package com.lingolife.backend.npc;

import static org.assertj.core.api.Assertions.assertThat;

import com.lingolife.backend.npc.entity.NpcAnimation;
import com.lingolife.backend.npc.entity.NpcBehavior;
import com.lingolife.backend.npc.entity.NpcEmployee;
import com.lingolife.backend.npc.entity.NpcRole;
import com.lingolife.backend.npc.entity.NpcRoutine;
import com.lingolife.backend.npc.entity.NpcRoutineStep;
import com.lingolife.backend.npc.entity.NpcSchedule;
import com.lingolife.backend.npc.entity.NpcWaypoint;
import jakarta.persistence.Table;
import java.util.Map;
import org.hibernate.annotations.Check;
import org.junit.jupiter.api.Test;

class NpcTableMappingTest {
  @Test
  void preservesExplicitTableNamesUsedByTheExistingSchema() {
    Map<Class<?>, String> names =
        Map.of(
            NpcAnimation.class, "npc_animations",
            NpcBehavior.class, "npc_behaviors",
            NpcEmployee.class, "npc_employees",
            NpcRole.class, "npc_roles",
            NpcRoutine.class, "npc_routines",
            NpcRoutineStep.class, "npc_routine_steps",
            NpcSchedule.class, "npc_schedules",
            NpcWaypoint.class, "npc_waypoints");

    names.forEach(
        (entity, name) -> assertThat(entity.getAnnotation(Table.class).name()).isEqualTo(name));
  }

  @Test
  void preservesUniqueKeysRequiredByIdempotentReferenceSeeds() {
    assertThat(NpcEmployee.class.getAnnotation(Table.class).uniqueConstraints())
        .anySatisfy(key -> assertThat(key.columnNames()).containsExactly("npc_code"));
    assertThat(NpcRole.class.getAnnotation(Table.class).uniqueConstraints())
        .anySatisfy(key -> assertThat(key.columnNames()).containsExactly("role_code"));
    assertThat(NpcBehavior.class.getAnnotation(Table.class).uniqueConstraints())
        .anySatisfy(
            key -> assertThat(key.columnNames()).containsExactly("role_id", "behavior_code"));
    assertThat(NpcRoutine.class.getAnnotation(Table.class).uniqueConstraints())
        .anySatisfy(
            key -> assertThat(key.columnNames()).containsExactly("role_id", "routine_code"));
    assertThat(NpcRoutineStep.class.getAnnotation(Table.class).uniqueConstraints())
        .anySatisfy(
            key -> assertThat(key.columnNames()).containsExactly("routine_id", "sequence_number"));
    assertThat(NpcWaypoint.class.getAnnotation(Table.class).uniqueConstraints())
        .anySatisfy(
            key -> assertThat(key.columnNames()).containsExactly("building_id", "waypoint_code"));
    assertThat(NpcAnimation.class.getAnnotation(Table.class).uniqueConstraints())
        .anySatisfy(key -> assertThat(key.columnNames()).containsExactly("animation_code"));
  }

  @Test
  void preservesIndexesAndChecksInJpaMetadata() {
    assertThat(NpcEmployee.class.getAnnotation(Table.class).indexes())
        .anySatisfy(index -> assertThat(index.columnList()).isEqualTo("building_id"));
    assertThat(NpcEmployee.class.getAnnotationsByType(Check.class))
        .anySatisfy(check -> assertThat(check.constraints()).isEqualTo("interaction_radius > 0"));
    assertThat(NpcSchedule.class.getAnnotation(Table.class).indexes())
        .anySatisfy(
            index -> assertThat(index.columnList()).isEqualTo("npc_id, day_of_week, start_time"));
    assertThat(NpcSchedule.class.getAnnotationsByType(Check.class))
        .anySatisfy(check -> assertThat(check.constraints()).isEqualTo("start_time < end_time"));
  }
}
