package com.lingolife.backend.dialogue.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.dto.ConversationDtos.ActionInvocationDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.ConversationMessageDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.ConversationSummaryDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.GrammarCorrectionDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnReply;
import com.lingolife.backend.conversation.enums.ConversationStatus;
import com.lingolife.backend.conversation.enums.DialogueMode;
import com.lingolife.backend.conversation.enums.MemoryType;
import com.lingolife.backend.conversation.enums.MessageSender;
import com.lingolife.backend.conversation.service.ConversationService;
import com.lingolife.backend.dialogue.dto.DialogueDtos.EndDialogueRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.SendDialogueMessageRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.StartDialogueRequest;
import com.lingolife.backend.dialogue.service.impl.DialogueOrchestratorServiceImpl;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionDto;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionSummaryDto;
import com.lingolife.backend.learning.dto.LearningDtos.ObjectiveDto;
import com.lingolife.backend.learning.dto.LearningDtos.ScenarioDto;
import com.lingolife.backend.learning.enums.LearningDifficulty;
import com.lingolife.backend.learning.enums.LearningObjectiveType;
import com.lingolife.backend.learning.enums.LearningSessionStatus;
import com.lingolife.backend.learning.service.LearningService;
import com.lingolife.backend.npc.dto.NpcEmployeeDto;
import com.lingolife.backend.npc.dto.NpcPromptProfileDto;
import com.lingolife.backend.npc.service.NpcDirectoryService;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class DialogueOrchestratorServiceTest {

  @Test
  void orchestratesScenarioStartTurnFeedbackMemoryAndExitSummary() {
    NpcDirectoryService npcService = mock(NpcDirectoryService.class);
    ConversationService conversationService = mock(ConversationService.class);
    LearningService learningService = mock(LearningService.class);
    DialogueOrchestratorService orchestrator =
        new DialogueOrchestratorServiceImpl(npcService, conversationService, learningService);

    UUID playerId = UUID.randomUUID();
    UUID convId = UUID.randomUUID();
    UUID sessionId = UUID.randomUUID();
    Instant now = Instant.now();

    NpcEmployeeDto leo =
        new NpcEmployeeDto(
            1L,
            "CAFE_LEO_BARISTA",
            1L,
            10L,
            "CAFE_BARISTA",
            "Barista",
            "Leo",
            "Head barista",
            "Warm",
            "4 years experience",
            "assets/3d/resident.glb",
            "en-US-male-warm",
            "en-US",
            0,
            0,
            -6.4,
            0,
            3.2f);
    ScenarioDto scenario =
        new ScenarioDto(
            20L,
            10L,
            1L,
            "CAFE_ORDER_DRINK_A1",
            "Order Your First Coffee",
            "Order a coffee",
            EnglishLevel.A1,
            LearningDifficulty.BEGINNER,
            List.of(
                new ObjectiveDto(
                    1L,
                    "CHOOSE_DRINK_SIZE",
                    "Order a drink",
                    LearningObjectiveType.TRANSACTION,
                    true,
                    1)));
    ConversationSummaryDto convSummary =
        new ConversationSummaryDto(
            convId, 1L, playerId, ConversationStatus.ACTIVE, EnglishLevel.A1, null, now, null, now);
    LearningSessionDto sessionDto =
        new LearningSessionDto(
            sessionId,
            playerId,
            20L,
            "CAFE_ORDER_DRINK_A1",
            "Order Your First Coffee",
            convId,
            LearningSessionStatus.IN_PROGRESS,
            null,
            now,
            null);

    when(npcService.getByCode("CAFE_LEO_BARISTA")).thenReturn(leo);
    when(learningService.getScenarioByCode("CAFE_ORDER_DRINK_A1")).thenReturn(scenario);
    when(conversationService.openConversation(1L, playerId, EnglishLevel.A1))
        .thenReturn(convSummary);
    when(learningService.startSession(playerId, 20L, convId)).thenReturn(sessionDto);

    var started =
        orchestrator.startDialogue(
            new StartDialogueRequest(
                playerId,
                null,
                "CAFE_LEO_BARISTA",
                EnglishLevel.A1,
                DialogueMode.SCENARIO,
                "CAFE_ORDER_DRINK_A1"));
    assertThat(started.conversationId()).isEqualTo(convId);
    assertThat(started.learningSessionId()).isEqualTo(sessionId);
    assertThat(started.openingReplyEn()).contains("Leo");

    when(conversationService.getConversation(convId, playerId)).thenReturn(convSummary);
    when(npcService.getPromptProfile(1L))
        .thenReturn(
            new NpcPromptProfileDto(
                1L,
                "CAFE_LEO_BARISTA",
                1L,
                10L,
                "CAFE_BARISTA",
                "Barista",
                "System prompt",
                "Leo",
                "Warm",
                "Story",
                "en-US-male-warm",
                "en-US"));
    when(learningService.findSessionByConversation(convId, playerId))
        .thenReturn(Optional.of(sessionDto));
    when(learningService.getScenarioById(20L)).thenReturn(scenario);
    when(conversationService.listRecentMessages(convId, playerId)).thenReturn(List.of());
    when(conversationService.recordPlayerMessage(eq(convId), eq(playerId), any()))
        .thenReturn(
            new ConversationMessageDto(
                100L,
                convId,
                MessageSender.PLAYER,
                "I want buy oat milk latte",
                null,
                null,
                null,
                2,
                now));
    when(conversationService.loadEffectiveKnowledge(1L, 10L, 1L)).thenReturn(List.of());
    when(conversationService.loadAllowedActions(10L)).thenReturn(List.of());
    when(conversationService.loadActiveMemories(1L, playerId)).thenReturn(List.of());
    when(conversationService.generateNpcReply(any()))
        .thenReturn(
            new LlmTurnReply(
                "One medium oat latte coming right up!",
                "Một ly oat latte cỡ vừa có ngay!",
                List.of("Thank you!"),
                new GrammarCorrectionDto(
                    true,
                    "I want buy oat milk latte",
                    "I'd like an oat milk latte, please.",
                    "Use I'd like"),
                new ActionInvocationDto("CREATE_ORDER", Map.of("itemName", "Oat Latte")),
                List.of("CHOOSE_DRINK_SIZE"),
                List.of("oat milk", "latte"),
                "local-fallback"));
    when(conversationService.recordNpcMessage(eq(convId), eq(playerId), any(), any(), any(), any()))
        .thenReturn(
            new ConversationMessageDto(
                101L,
                convId,
                MessageSender.NPC,
                "One medium oat latte coming right up!",
                "Một ly oat latte cỡ vừa có ngay!",
                "I'd like an oat milk latte, please.",
                "Thank you!",
                3,
                now));

    var turn =
        orchestrator.sendMessage(
            convId,
            new SendDialogueMessageRequest(
                playerId,
                "I want buy oat milk latte",
                DialogueMode.SCENARIO,
                EnglishLevel.A1,
                null));

    assertThat(turn.action()).isNotNull();
    assertThat(turn.action().actionCode()).isEqualTo("CREATE_ORDER");
    verify(learningService).recordFeedback(any());
    verify(conversationService)
        .recordMemory(eq(1L), eq(playerId), eq(MemoryType.LEARNING), any(), eq((short) 3));

    when(npcService.getById(1L)).thenReturn(leo);
    when(conversationService.listAllMessages(convId, playerId))
        .thenReturn(
            List.of(
                new ConversationMessageDto(
                    100L,
                    convId,
                    MessageSender.PLAYER,
                    "I want buy oat milk latte",
                    null,
                    null,
                    null,
                    2,
                    now)));
    when(learningService.completeSession(sessionId, playerId, 90, false))
        .thenReturn(new LearningSessionSummaryDto(sessionDto, scenario.objectives(), List.of()));

    var exit = orchestrator.endDialogue(convId, new EndDialogueRequest(playerId, 90, false));
    assertThat(exit.totalTurns()).isEqualTo(1);
    assertThat(exit.npcName()).isEqualTo("Leo");
    verify(conversationService).endConversation(eq(convId), eq(playerId), any());
  }
}
