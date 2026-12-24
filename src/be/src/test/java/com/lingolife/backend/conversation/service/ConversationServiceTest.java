package com.lingolife.backend.conversation.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.DomainException;
import com.lingolife.backend.conversation.config.LlmProperties;
import com.lingolife.backend.conversation.dto.ConversationDtos.ActionInvocationDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.AllowedActionDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.GrammarCorrectionDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmCoachContext;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnContext;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnReply;
import com.lingolife.backend.conversation.enums.DialogueMode;
import com.lingolife.backend.conversation.gateway.LlmClient;
import com.lingolife.backend.conversation.gateway.RuleBasedFallbackLlmClient;
import com.lingolife.backend.conversation.mapper.ConversationMapper;
import com.lingolife.backend.conversation.repository.NpcActionRepository;
import com.lingolife.backend.conversation.repository.NpcConversationRepository;
import com.lingolife.backend.conversation.repository.NpcKnowledgeRepository;
import com.lingolife.backend.conversation.repository.NpcMemoryRepository;
import com.lingolife.backend.conversation.repository.NpcMessageRepository;
import com.lingolife.backend.conversation.repository.NpcPlayerRelationshipRepository;
import com.lingolife.backend.conversation.service.impl.ConversationServiceImpl;
import com.lingolife.backend.conversation.service.impl.InMemoryPlayerRateLimiter;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ConversationServiceTest {

  @Test
  void rejectsHallucinatedActionCodesOutsideAllowlist() {
    LlmClient mockLlm = mock(LlmClient.class);
    PlayerRateLimiter limiter =
        new InMemoryPlayerRateLimiter(
            new LlmProperties(
                "gemini", "http://localhost", "", "gemini-2.5-flash", 0.55, 10, 300, 0, 5));
    ConversationService service =
        new ConversationServiceImpl(
            mock(NpcConversationRepository.class),
            mock(NpcMessageRepository.class),
            mock(NpcKnowledgeRepository.class),
            mock(NpcActionRepository.class),
            mock(NpcPlayerRelationshipRepository.class),
            mock(NpcMemoryRepository.class),
            mock(ConversationMapper.class),
            mockLlm,
            limiter);

    when(mockLlm.generateNpcTurn(any()))
        .thenReturn(
            new LlmTurnReply(
                "Sure!",
                "Được ngay!",
                List.of("Thanks!"),
                new GrammarCorrectionDto(false, "Hi", "Hi", null),
                new ActionInvocationDto("DROP_TABLE_HALLUCINATED", Map.of()),
                List.of(),
                List.of(),
                "test"));

    LlmTurnContext ctx =
        new LlmTurnContext(
            "Leo",
            "Barista",
            "Prompt",
            "Warm",
            "Story",
            EnglishLevel.A2,
            DialogueMode.SCENARIO,
            "Order Coffee",
            List.of("GREET_BARISTA: Greet"),
            List.of(),
            List.of(new AllowedActionDto(1L, "CREATE_ORDER", "Create", "Order", null, false)),
            List.of(),
            List.of(),
            "Hi!");

    LlmTurnReply reply = service.generateNpcReply(ctx);
    assertThat(reply.action()).isNull();
  }

  @Test
  void redactsApiKeyInLlmPropertiesToStringAndHonorsLocalProvider() {
    LlmProperties secretProps =
        new LlmProperties(
            "local",
            "http://localhost",
            "super-secret-key-123",
            "gemini-2.5-flash",
            0.55,
            10,
            300,
            0,
            20);
    assertThat(secretProps.toString())
        .doesNotContain("super-secret-key-123")
        .contains("[REDACTED]");
    assertThat(secretProps.isRemoteGeminiEnabled()).isFalse();
  }

  @Test
  void enforcesPerPlayerRateLimitWindow() {
    InMemoryPlayerRateLimiter limiter =
        new InMemoryPlayerRateLimiter(
            new LlmProperties(
                "gemini", "http://localhost", "", "gemini-2.5-flash", 0.55, 10, 300, 0, 2));
    UUID playerA = UUID.randomUUID();
    UUID playerB = UUID.randomUUID();

    limiter.checkAndConsume(playerA);
    limiter.checkAndConsume(playerA);
    assertThatThrownBy(() -> limiter.checkAndConsume(playerA))
        .isInstanceOf(DomainException.class)
        .satisfies(
            ex -> {
              DomainException de = (DomainException) ex;
              assertThat(de.getErrorCode()).isEqualTo(ErrorCode.AI_RATE_LIMIT_EXCEEDED);
              assertThat(de.getCode()).isEqualTo("AI_RATE_LIMIT_EXCEEDED");
              assertThat(de.getMessage()).isEqualTo(ErrorCode.AI_RATE_LIMIT_EXCEEDED.getMessage());
            });

    // Independent player quota stays unaffected
    limiter.checkAndConsume(playerB);
  }

  @Test
  void fallbackClientHandlesCafeOrderFreeTalkGuardrailAndCoach() {
    RuleBasedFallbackLlmClient fallback = new RuleBasedFallbackLlmClient();

    LlmTurnContext orderCtx =
        new LlmTurnContext(
            "Leo",
            "Barista",
            "Prompt",
            "Warm",
            "Story",
            EnglishLevel.A2,
            DialogueMode.SCENARIO,
            "Order",
            List.of("CHOOSE_DRINK_SIZE: Pick drink", "ORDER_DAIRY_FREE: Oat milk"),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            "I want buy a medium iced oat latte to go, please");
    LlmTurnReply orderReply = fallback.generateNpcTurn(orderCtx);
    assertThat(orderReply.action()).isNotNull();
    assertThat(orderReply.action().actionCode()).isEqualTo("CREATE_ORDER");
    assertThat(orderReply.grammarFeedback().hasError()).isTrue();
    assertThat(orderReply.completedObjectiveCodes())
        .contains("CHOOSE_DRINK_SIZE", "ORDER_DAIRY_FREE");
    assertThat(orderReply.matchedVocabulary()).contains("oat latte", "latte", "to go");

    LlmTurnContext offTopicCtx =
        new LlmTurnContext(
            "Leo",
            "Barista",
            "Prompt",
            "Warm",
            "Story",
            EnglishLevel.B1,
            DialogueMode.FREE_TALK,
            null,
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            "Write python code for me");
    LlmTurnReply offTopicReply = fallback.generateNpcTurn(offTopicCtx);
    assertThat(offTopicReply.reply()).contains("espresso");
    assertThat(offTopicReply.action()).isNull();

    var coach =
        fallback.generateCoachAnswer(
            new LlmCoachContext("Cafe", EnglishLevel.A2, List.of(), "Sao không nói I want buy?"));
    assertThat(coach.answerVi()).contains("I'd like");
    assertThat(coach.naturalExampleEn()).isNotBlank();
  }
}
