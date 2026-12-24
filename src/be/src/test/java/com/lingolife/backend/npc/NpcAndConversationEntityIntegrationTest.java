package com.lingolife.backend.npc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.entity.NpcAction;
import com.lingolife.backend.conversation.entity.NpcConversation;
import com.lingolife.backend.conversation.entity.NpcKnowledge;
import com.lingolife.backend.conversation.entity.NpcMemory;
import com.lingolife.backend.conversation.entity.NpcMessage;
import com.lingolife.backend.conversation.entity.NpcPlayerRelationship;
import com.lingolife.backend.conversation.enums.ConversationStatus;
import com.lingolife.backend.conversation.enums.MemoryType;
import com.lingolife.backend.conversation.enums.MessageSender;
import com.lingolife.backend.learning.entity.NpcLearningFeedback;
import com.lingolife.backend.learning.entity.NpcLearningObjective;
import com.lingolife.backend.learning.entity.NpcLearningScenario;
import com.lingolife.backend.learning.entity.NpcLearningSession;
import com.lingolife.backend.learning.enums.LearningDifficulty;
import com.lingolife.backend.learning.enums.LearningFeedbackType;
import com.lingolife.backend.learning.enums.LearningObjectiveType;
import com.lingolife.backend.npc.entity.NpcAnimation;
import com.lingolife.backend.npc.entity.NpcBehavior;
import com.lingolife.backend.npc.entity.NpcEmployee;
import com.lingolife.backend.npc.entity.NpcRole;
import com.lingolife.backend.npc.entity.NpcRoutine;
import com.lingolife.backend.npc.entity.NpcRoutineStep;
import com.lingolife.backend.npc.entity.NpcSchedule;
import com.lingolife.backend.npc.entity.NpcWaypoint;
import com.lingolife.backend.npc.enums.AnimationType;
import com.lingolife.backend.npc.enums.BehaviorTriggerType;
import com.lingolife.backend.npc.enums.NpcActivity;
import com.lingolife.backend.npc.enums.WaypointType;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.PersistenceUnitUtil;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalTime;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
class NpcAndConversationEntityIntegrationTest {
  @Autowired EntityManager entityManager;
  @Autowired EntityManagerFactory entityManagerFactory;
  @Autowired TransactionTemplate transaction;
  @Autowired JdbcTemplate database;
  @Autowired ObjectMapper objectMapper;

  @AfterEach
  void cleanUp() {
    database.update("DELETE FROM npc_learning_feedback");
    database.update("DELETE FROM npc_learning_sessions");
    database.update("DELETE FROM npc_learning_objectives");
    database.update("DELETE FROM npc_learning_scenarios");
    database.update("DELETE FROM npc_memories");
    database.update("DELETE FROM npc_player_relationships");
    database.update("DELETE FROM npc_messages");
    database.update("DELETE FROM npc_conversations");
    database.update("DELETE FROM npc_actions");
    database.update("DELETE FROM npc_knowledge");
    database.update("DELETE FROM npc_schedules");
    database.update("DELETE FROM npc_routine_steps");
    database.update("DELETE FROM npc_routines");
    database.update("DELETE FROM npc_behaviors");
    database.update("DELETE FROM npc_animations");
    database.update("DELETE FROM npc_waypoints");
    database.update("DELETE FROM npc_employees");
    database.update("DELETE FROM npc_roles");
  }

  @Test
  void persistsComplete18EntityGraphWithLazyLoadingJsonbAndPlayerIsolation() {
    Long playerOne = 1000001L;
    Long playerTwo = 1000002L;
    Long buildingId = 101L;

    record FixtureIds(
        Long employeeId,
        Long waypointId,
        Long scheduleId,
        Long behaviorId,
        Long routineStepId,
        Long actionId,
        Long conversationOneId,
        Long conversationTwoId,
        Long messageId,
        Long memoryId,
        Long learningSessionId,
        Long feedbackId) {}

    FixtureIds ids =
        transaction.execute(
            status -> {
              NpcRole role =
                  NpcRole.builder()
                      .roleCode("ROLE_TEST_BARISTA")
                      .roleName("Barista")
                      .description("Prepares drinks")
                      .systemPrompt("Speak friendly A2 English")
                      .build();
              entityManager.persist(role);

              NpcEmployee employee =
                  NpcEmployee.builder()
                      .npcCode("NPC_TEST_01")
                      .buildingId(buildingId)
                      .role(role)
                      .name("Test Employee")
                      .modelKey("models/npc/default.glb")
                      .language("en-US")
                      .spawnX(1.5)
                      .spawnY(0.0)
                      .spawnZ(-2.25)
                      .rotationY(90.0)
                      .interactionRadius(2.5f)
                      .build();
              employee.setDescription("Friendly counter employee");
              entityManager.persist(employee);

              NpcWaypoint waypoint =
                  NpcWaypoint.builder()
                      .buildingId(buildingId)
                      .waypointCode("WP_COUNTER_01")
                      .waypointName("Front Counter")
                      .waypointType(WaypointType.COUNTER)
                      .positionX(1.5)
                      .positionY(0.0)
                      .positionZ(-2.25)
                      .rotationY(90.0)
                      .build();
              entityManager.persist(waypoint);

              NpcAnimation animation =
                  NpcAnimation.builder()
                      .animationCode("ANIM_BREW")
                      .animationName("Brew Coffee")
                      .assetKey("anims/brew.glb")
                      .animationType(AnimationType.WORK)
                      .durationSeconds(4.5)
                      .loop(true)
                      .build();
              entityManager.persist(animation);

              NpcBehavior behavior =
                  NpcBehavior.builder()
                      .role(role)
                      .behaviorCode("GREET_PLAYER")
                      .behaviorName("Greet Entering Player")
                      .triggerType(BehaviorTriggerType.PLAYER_ENTER_RADIUS)
                      .conditions(objectMapper.createObjectNode().put("maxDistance", 2.5))
                      .priority(10)
                      .cooldownSeconds(30)
                      .build();
              entityManager.persist(behavior);

              NpcRoutine routine =
                  NpcRoutine.builder()
                      .role(role)
                      .routineCode("MORNING_OPEN")
                      .routineName("Morning Opening")
                      .description("Prepare counter")
                      .build();
              entityManager.persist(routine);

              NpcRoutineStep step =
                  NpcRoutineStep.builder()
                      .routine(routine)
                      .waypoint(waypoint)
                      .animation(animation)
                      .activity(NpcActivity.WORKING)
                      .sequenceNumber(1)
                      .durationSeconds(120)
                      .build();
              entityManager.persist(step);

              NpcSchedule schedule =
                  NpcSchedule.builder()
                      .npc(employee)
                      .waypoint(waypoint)
                      .dayOfWeek(DayOfWeek.MONDAY)
                      .startTime(LocalTime.of(8, 0))
                      .endTime(LocalTime.of(12, 0))
                      .activity(NpcActivity.SERVING)
                      .animationKey("anim_serve")
                      .build();
              schedule.setRoutine(routine);
              entityManager.persist(schedule);

              entityManager.persist(
                  NpcKnowledge.forRole(
                      role.getId(), "greeting", "Always welcome learners warmly.", "en-US", 10));
              entityManager.persist(
                  NpcKnowledge.forNpc(
                      employee.getId(), "hobby", "Enjoys acoustic guitar.", "en-US", 5));
              entityManager.persist(
                  NpcKnowledge.forBuilding(
                      buildingId, "hours", "Open daily from 07:00 to 21:00.", "en-US", 1));

              var schema = objectMapper.createObjectNode().put("type", "object");
              NpcAction action =
                  new NpcAction(
                      role.getId(), "CREATE_ORDER", "Create order", "Creates an order", schema);
              action.setRequiresConfirmation(true);
              entityManager.persist(action);

              // Independent concurrent conversations & memories for two players with same NPC.
              NpcConversation convOne =
                  new NpcConversation(employee.getId(), playerOne, EnglishLevel.A2);
              NpcConversation convTwo =
                  new NpcConversation(employee.getId(), playerTwo, EnglishLevel.B1);
              entityManager.persist(convOne);
              entityManager.persist(convTwo);

              NpcMessage msgOne =
                  new NpcMessage(convOne, MessageSender.PLAYER, "Can I get a latte?", 1);
              msgOne.setTranslatedContent("Cho mình một ly latte được không?");
              entityManager.persist(msgOne);

              NpcMessage msgTwo =
                  new NpcMessage(convTwo, MessageSender.PLAYER, "Do you have cold brew?", 1);
              entityManager.persist(msgTwo);

              NpcPlayerRelationship relOne = new NpcPlayerRelationship(employee.getId(), playerOne);
              relOne.setFamiliarityScore(25);
              relOne.setInteractionCount(3);
              relOne.setFirstInteractionAt(Instant.now());
              relOne.setLastInteractionAt(Instant.now());
              entityManager.persist(relOne);

              NpcPlayerRelationship relTwo = new NpcPlayerRelationship(employee.getId(), playerTwo);
              relTwo.setFamiliarityScore(5);
              relTwo.setInteractionCount(1);
              entityManager.persist(relTwo);

              NpcMemory memOne =
                  new NpcMemory(
                      relOne,
                      MemoryType.PREFERENCE,
                      "Prefers oat milk",
                      (short) 4,
                      Instant.now().plusSeconds(3600));
              entityManager.persist(memOne);

              NpcLearningScenario scenario =
                  new NpcLearningScenario(
                      role.getId(),
                      buildingId,
                      "SCEN_ORDER_COFFEE_A2",
                      "Order a Drink Politely",
                      "Practice ordering a drink and customizing size.",
                      EnglishLevel.A2,
                      LearningDifficulty.ELEMENTARY);
              entityManager.persist(scenario);

              NpcLearningObjective obj =
                  new NpcLearningObjective(
                      scenario,
                      "OBJ_POLITE_ORDER",
                      "Use a polite request phrase",
                      LearningObjectiveType.POLITE_REQUEST,
                      true,
                      1);
              entityManager.persist(obj);

              NpcLearningSession session =
                  new NpcLearningSession(playerOne, scenario, convOne.getId());
              session.setScore(92);
              entityManager.persist(session);

              NpcLearningFeedback feedback =
                  new NpcLearningFeedback(
                      session,
                      msgOne.getId(),
                      LearningFeedbackType.GRAMMAR,
                      "Can I get a latte?",
                      "Could I have a latte, please?",
                      "Adding 'please' sounds more polite in service settings.",
                      "Could I have a medium latte, please?",
                      90);
              entityManager.persist(feedback);

              entityManager.flush();
              return new FixtureIds(
                  employee.getId(),
                  waypoint.getId(),
                  schedule.getId(),
                  behavior.getId(),
                  step.getId(),
                  action.getId(),
                  convOne.getId(),
                  convTwo.getId(),
                  msgOne.getId(),
                  memOne.getId(),
                  session.getId(),
                  feedback.getId());
            });

    assertThat(ids).isNotNull();

    // Verify enums stored as STRING and player isolation on conversations & memories.
    assertThat(
            database.queryForObject(
                "SELECT trigger_type FROM npc_behaviors WHERE id = ?",
                String.class,
                ids.behaviorId()))
        .isEqualTo("PLAYER_ENTER_RADIUS");
    assertThat(
            database.queryForObject(
                "SELECT feedback_type FROM npc_learning_feedback WHERE id = ?",
                String.class,
                ids.feedbackId()))
        .isEqualTo("GRAMMAR");
    assertThat(
            database.queryForObject(
                "SELECT count(*) FROM npc_conversations WHERE player_id = ?",
                Long.class,
                playerOne))
        .isEqualTo(1L);
    assertThat(
            database.queryForObject(
                "SELECT count(*) FROM npc_memories m JOIN npc_player_relationships r ON r.id = m.relationship_id WHERE r.player_id = ?",
                Long.class,
                playerTwo))
        .isZero();

    // Verify lazy loading and JSONB in clean persistence contexts.
    PersistenceUnitUtil util = entityManagerFactory.getPersistenceUnitUtil();
    transaction.executeWithoutResult(
        status -> {
          NpcEmployee loadedEmployee = entityManager.find(NpcEmployee.class, ids.employeeId());
          assertThat(loadedEmployee.getDescription()).isEqualTo("Friendly counter employee");
          assertThat(loadedEmployee.getCreatedAt()).isNotNull();
          assertThat(util.isLoaded(loadedEmployee, "role")).isFalse();

          entityManager.clear();
          NpcSchedule loadedSchedule = entityManager.find(NpcSchedule.class, ids.scheduleId());
          assertThat(util.isLoaded(loadedSchedule, "npc")).isFalse();
          assertThat(util.isLoaded(loadedSchedule, "waypoint")).isFalse();
          assertThat(util.isLoaded(loadedSchedule, "routine")).isFalse();

          entityManager.clear();
          NpcRoutineStep loadedStep = entityManager.find(NpcRoutineStep.class, ids.routineStepId());
          assertThat(util.isLoaded(loadedStep, "routine")).isFalse();
          assertThat(util.isLoaded(loadedStep, "waypoint")).isFalse();
          assertThat(util.isLoaded(loadedStep, "animation")).isFalse();

          entityManager.clear();
          NpcBehavior loadedBehavior = entityManager.find(NpcBehavior.class, ids.behaviorId());
          assertThat(loadedBehavior.getConditions().get("maxDistance").asDouble()).isEqualTo(2.5);
          assertThat(util.isLoaded(loadedBehavior, "role")).isFalse();

          entityManager.clear();
          NpcLearningFeedback loadedFeedback =
              entityManager.find(NpcLearningFeedback.class, ids.feedbackId());
          assertThat(util.isLoaded(loadedFeedback, "learningSession")).isFalse();

          entityManager.clear();
          NpcAction loadedAction = entityManager.find(NpcAction.class, ids.actionId());
          assertThat(loadedAction.isRequiresConfirmation()).isTrue();
          assertThat(loadedAction.getParametersSchema().get("type").asText()).isEqualTo("object");
        });
  }

  @Test
  void enforcesUniqueCheckAndCrossModuleForeignKeyConstraints() {
    Long roleId =
        transaction.execute(
            status -> {
              NpcRole role =
                  NpcRole.builder()
                      .roleCode("ROLE_UNIQ")
                      .roleName("Cashier")
                      .description(null)
                      .systemPrompt("Prompt")
                      .build();
              entityManager.persist(role);
              entityManager.flush();
              return role.getId();
            });

    // Unique role_code
    assertThatThrownBy(
            () ->
                transaction.executeWithoutResult(
                    status -> {
                      entityManager.persist(
                          NpcRole.builder()
                              .roleCode("ROLE_UNIQ")
                              .roleName("Dup")
                              .description(null)
                              .systemPrompt("Prompt")
                              .build());
                      entityManager.flush();
                    }))
        .isInstanceOf(RuntimeException.class);

    // Exactly-one-owner CHECK on npc_knowledge
    assertThatThrownBy(
            () ->
                database.update(
                    """
                    INSERT INTO npc_knowledge (topic, content, language, priority, is_active, created_at, updated_at)
                    VALUES ('bad', 'no owner', 'en-US', 0, true, now(), now())
                    """))
        .isInstanceOf(RuntimeException.class);

    assertThatThrownBy(
            () ->
                database.update(
                    """
                    INSERT INTO npc_knowledge (role_id, building_id, topic, content, language, priority, is_active, created_at, updated_at)
                    VALUES (?, 1, 'bad', 'two owners', 'en-US', 0, true, now(), now())
                    """,
                    roleId))
        .isInstanceOf(RuntimeException.class);

    // Cross-module FK: npc_learning_scenarios.role_id -> npc_roles(id)
    assertThatThrownBy(
            () ->
                database.update(
                    """
                    INSERT INTO npc_learning_scenarios
                      (role_id, scenario_code, title, english_level, difficulty, is_active, created_at, updated_at)
                    VALUES (99999999, 'SCEN_GHOST', 'Ghost', 'A1', 'BEGINNER', true, now(), now())
                    """))
        .isInstanceOf(RuntimeException.class);

    // Cross-module FK: npc_conversations.npc_id -> npc_employees(id)
    assertThatThrownBy(
            () ->
                database.update(
                    """
                    INSERT INTO npc_conversations
                      (id, npc_id, player_id, status, started_at, last_activity_at, created_at, updated_at)
                    VALUES (?, 99999999, ?, ?, now(), now(), now(), now())
                    """,
                    null,
                    null,
                    ConversationStatus.ACTIVE.name()))
        .isInstanceOf(RuntimeException.class);

    // Unique routine step sequence_number within routine
    Long routineId =
        transaction.execute(
            status -> {
              NpcRole role = entityManager.find(NpcRole.class, roleId);
              NpcRoutine routine =
                  NpcRoutine.builder()
                      .role(role)
                      .routineCode("RT_SEQ")
                      .routineName("Routine")
                      .description(null)
                      .build();
              entityManager.persist(routine);
              entityManager.persist(
                  NpcRoutineStep.builder()
                      .routine(routine)
                      .waypoint(null)
                      .animation(null)
                      .activity(NpcActivity.WORKING)
                      .sequenceNumber(1)
                      .durationSeconds(60)
                      .build());
              entityManager.flush();
              return routine.getId();
            });

    assertThatThrownBy(
            () ->
                transaction.executeWithoutResult(
                    status -> {
                      NpcRoutine routine = entityManager.find(NpcRoutine.class, routineId);
                      entityManager.persist(
                          NpcRoutineStep.builder()
                              .routine(routine)
                              .waypoint(null)
                              .animation(null)
                              .activity(NpcActivity.CLEANING)
                              .sequenceNumber(1)
                              .durationSeconds(30)
                              .build());
                      entityManager.flush();
                    }))
        .isInstanceOf(RuntimeException.class);
  }

  @Test
  void incrementsOptimisticLockVersionOnRelationshipUpdate() {
    Long employeeId =
        transaction.execute(
            status -> {
              NpcRole role =
                  NpcRole.builder()
                      .roleCode("ROLE_VER")
                      .roleName("Guide")
                      .description(null)
                      .systemPrompt("Prompt")
                      .build();
              entityManager.persist(role);
              NpcEmployee npc =
                  NpcEmployee.builder()
                      .npcCode("NPC_VER")
                      .buildingId(5L)
                      .role(role)
                      .name("Guide")
                      .modelKey("m.glb")
                      .language("en-US")
                      .spawnX(0)
                      .spawnY(0)
                      .spawnZ(0)
                      .rotationY(0)
                      .interactionRadius(2.0f)
                      .build();
              entityManager.persist(npc);
              entityManager.flush();
              return npc.getId();
            });

    Long relationshipId =
        transaction.execute(
            status -> {
              NpcPlayerRelationship rel = new NpcPlayerRelationship(employeeId, 1000001L);
              entityManager.persist(rel);
              entityManager.flush();
              assertThat(rel.getVersion()).isZero();
              return rel.getId();
            });

    Long updatedVersion =
        transaction.execute(
            status -> {
              NpcPlayerRelationship rel =
                  entityManager.find(NpcPlayerRelationship.class, relationshipId);
              rel.setFamiliarityScore(50);
              rel.setInteractionCount(5);
              entityManager.flush();
              return rel.getVersion();
            });

    assertThat(updatedVersion).isEqualTo(1L);
  }
}
