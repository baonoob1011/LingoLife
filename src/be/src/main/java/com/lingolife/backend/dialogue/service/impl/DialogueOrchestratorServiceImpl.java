package com.lingolife.backend.dialogue.service.impl;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.DomainException;
import com.lingolife.backend.conversation.dto.request.LlmCoachRequest;
import com.lingolife.backend.conversation.dto.request.LlmTurnRequest;
import com.lingolife.backend.conversation.dto.response.AllowedActionResponse;
import com.lingolife.backend.conversation.dto.response.ConversationMessageResponse;
import com.lingolife.backend.conversation.dto.response.ConversationSummaryResponse;
import com.lingolife.backend.conversation.dto.response.KnowledgeEntryResponse;
import com.lingolife.backend.conversation.dto.response.LlmCoachResponse;
import com.lingolife.backend.conversation.dto.response.LlmTurnResponse;
import com.lingolife.backend.conversation.dto.response.MemoryItemResponse;
import com.lingolife.backend.conversation.enums.ConversationStatus;
import com.lingolife.backend.conversation.enums.DialogueMode;
import com.lingolife.backend.conversation.enums.MemoryType;
import com.lingolife.backend.conversation.enums.MessageSender;
import com.lingolife.backend.conversation.service.ConversationService;
import com.lingolife.backend.dialogue.dto.request.AskCoachRequest;
import com.lingolife.backend.dialogue.dto.request.EndDialogueRequest;
import com.lingolife.backend.dialogue.dto.request.SendDialogueMessageRequest;
import com.lingolife.backend.dialogue.dto.request.StartDialogueRequest;
import com.lingolife.backend.dialogue.dto.response.CoachAnswerResponse;
import com.lingolife.backend.dialogue.dto.response.DialogueExitSummaryResponse;
import com.lingolife.backend.dialogue.dto.response.DialogueTurnResponse;
import com.lingolife.backend.dialogue.dto.response.StartDialogueResponse;
import com.lingolife.backend.dialogue.service.DialogueOrchestratorService;
import com.lingolife.backend.learning.dto.request.RecordFeedbackRequest;
import com.lingolife.backend.learning.dto.response.LearningFeedbackResponse;
import com.lingolife.backend.learning.dto.response.LearningSessionResponse;
import com.lingolife.backend.learning.dto.response.LearningSessionSummaryResponse;
import com.lingolife.backend.learning.dto.response.ScenarioResponse;
import com.lingolife.backend.learning.enums.LearningFeedbackType;
import com.lingolife.backend.learning.service.LearningService;
import com.lingolife.backend.npc.dto.response.NpcEmployeeResponse;
import com.lingolife.backend.npc.dto.response.NpcPromptProfileResponse;
import com.lingolife.backend.npc.service.NpcDirectoryService;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Shop-agnostic dialogue orchestrator coordinating NPC persona, grounded Conversation Engine, and
 * Learning session tracking strictly via public module service interfaces.
 */
@Service
@RequiredArgsConstructor
public class DialogueOrchestratorServiceImpl implements DialogueOrchestratorService {
  private static final short DEFAULT_MEMORY_IMPORTANCE = 3;

  private final NpcDirectoryService npcDirectoryService;
  private final ConversationService conversationService;
  private final LearningService learningService;

  @Override
  @Transactional
  public StartDialogueResponse startDialogue(StartDialogueRequest request) {
    DialogueMode mode = validateConversationMode(request.mode());
    NpcEmployeeResponse npc = resolveNpc(request.npcId(), request.npcCode());
    EnglishLevel level = resolveLevel(request.englishLevel(), null);
    ScenarioResponse scenario =
        resolveOpeningScenario(npc.buildingId(), level, mode, request.scenarioCode());

    ConversationSummaryResponse conv =
        conversationService.openConversation(npc.id(), request.playerId(), level);
    LearningSessionResponse session =
        scenario != null
            ? learningService.startSession(request.playerId(), scenario.id(), conv.id())
            : null;

    OpeningLines opening = buildOpeningLines(npc, scenario, mode);
    conversationService.recordNpcMessage(
        conv.id(),
        request.playerId(),
        opening.en(),
        opening.vi(),
        null,
        opening.suggestions().isEmpty() ? null : opening.suggestions().get(0));

    return new StartDialogueResponse(
        conv.id(),
        session != null ? session.id() : null,
        npc.id(),
        npc.npcCode(),
        npc.name(),
        npc.roleName(),
        npc.voiceKey(),
        level,
        mode,
        scenario != null ? scenario.scenarioCode() : null,
        scenario != null ? scenario.title() : null,
        scenario != null ? scenario.objectives() : List.of(),
        opening.en(),
        opening.vi(),
        opening.suggestions());
  }

  @Override
  public DialogueTurnResponse sendMessage(Long conversationId, SendDialogueMessageRequest request) {
    DialogueMode mode = validateConversationMode(request.mode());
    ConversationSummaryResponse conversation =
        requireActiveConversation(conversationId, request.playerId());
    // Enforce per-player rate limit AFTER verifying ACTIVE state and BEFORE persisting messages
    conversationService.enforceRateLimit(request.playerId());

    NpcPromptProfileResponse profile = npcDirectoryService.getPromptProfile(conversation.npcId());
    EnglishLevel level = resolveLevel(request.englishLevel(), conversation.englishLevel());
    Optional<LearningSessionResponse> activeSession =
        learningService.findSessionByConversation(conversationId, request.playerId());
    ScenarioResponse scenario = resolveScenarioForTurn(request.scenarioCode(), activeSession);

    List<ConversationMessageResponse> historyBefore =
        conversationService.listRecentMessages(conversationId, request.playerId());
    ConversationMessageResponse playerMsg =
        conversationService.recordPlayerMessage(
            conversationId, request.playerId(), request.message());

    LlmTurnRequest llmContext =
        buildLlmTurnRequest(
            profile, request.playerId(), level, mode, scenario, historyBefore, request.message());
    LlmTurnResponse aiReply = conversationService.generateNpcReply(llmContext);

    ConversationMessageResponse npcMsg =
        persistReplyAndFeedback(
            conversationId, request.playerId(), playerMsg, activeSession, aiReply);
    recordLearnedVocabularyMemory(profile.npcId(), request.playerId(), aiReply.matchedVocabulary());

    return new DialogueTurnResponse(
        conversationId,
        playerMsg.id(),
        npcMsg.id(),
        mode,
        aiReply.reply(),
        aiReply.translatedContent(),
        aiReply.suggestedResponses(),
        aiReply.grammarFeedback(),
        aiReply.action(),
        aiReply.completedObjectiveCodes(),
        aiReply.matchedVocabulary(),
        aiReply.provider());
  }

  @Override
  public CoachAnswerResponse askCoach(Long conversationId, AskCoachRequest request) {
    ConversationSummaryResponse conversation =
        conversationService.getConversation(conversationId, request.playerId());
    conversationService.enforceRateLimit(request.playerId());

    NpcPromptProfileResponse profile = npcDirectoryService.getPromptProfile(conversation.npcId());
    EnglishLevel level = resolveLevel(request.englishLevel(), conversation.englishLevel());
    List<ConversationMessageResponse> recent =
        conversationService.listRecentMessages(conversationId, request.playerId());
    String shopContext =
        conversationService
            .loadEffectiveKnowledge(profile.npcId(), profile.roleId(), profile.buildingId())
            .stream()
            .map(k -> k.topic() + ": " + k.content())
            .collect(Collectors.joining("\n"));

    LlmCoachResponse answer =
        conversationService.generateCoachReply(
            new LlmCoachRequest(shopContext, level, recent, request.question().trim()));

    return new CoachAnswerResponse(
        conversationId,
        answer.answerVi(),
        answer.naturalExampleEn(),
        answer.pronunciationTip(),
        answer.suggestedVocabWord(),
        answer.suggestedVocabMeaningVi(),
        answer.provider());
  }

  @Override
  @Transactional
  public DialogueExitSummaryResponse endDialogue(Long conversationId, EndDialogueRequest request) {
    ConversationSummaryResponse conversation =
        conversationService.getConversation(conversationId, request.playerId());
    NpcEmployeeResponse npc = npcDirectoryService.getById(conversation.npcId());
    List<String> playerSentences =
        conversationService.listAllMessages(conversationId, request.playerId()).stream()
            .filter(m -> m.sender() == MessageSender.PLAYER)
            .map(ConversationMessageResponse::content)
            .toList();

    String summaryText =
        playerSentences.isEmpty()
            ? "Visited " + npc.name() + " without completing dialogue turns."
            : "Completed " + playerSentences.size() + " turns with " + npc.name() + ".";
    conversationService.endConversation(conversationId, request.playerId(), summaryText);

    Optional<LearningSessionResponse> activeSession =
        learningService.findSessionByConversation(conversationId, request.playerId());
    Long learningSessionId = null;
    List<LearningFeedbackResponse> feedbackItems = List.of();
    if (activeSession.isPresent()) {
      learningSessionId = activeSession.get().id();
      LearningSessionSummaryResponse sessionSummary =
          learningService.completeSession(
              learningSessionId, request.playerId(), request.score(), request.abandoned());
      feedbackItems = sessionSummary.feedbackItems();
    }

    return new DialogueExitSummaryResponse(
        conversationId,
        learningSessionId,
        npc.name(),
        summaryText,
        playerSentences.size(),
        playerSentences,
        feedbackItems);
  }

  private DialogueMode validateConversationMode(DialogueMode requested) {
    if (requested == DialogueMode.COACH) {
      throw new DomainException(ErrorCode.INVALID_DIALOGUE_MODE);
    }
    return requested != null ? requested : DialogueMode.SCENARIO;
  }

  private ConversationSummaryResponse requireActiveConversation(
      Long conversationId, Long playerId) {
    ConversationSummaryResponse conversation =
        conversationService.getConversation(conversationId, playerId);
    if (conversation.status() != ConversationStatus.ACTIVE) {
      throw new DomainException(ErrorCode.CONVERSATION_ALREADY_CLOSED);
    }
    return conversation;
  }

  private EnglishLevel resolveLevel(EnglishLevel requested, EnglishLevel fallback) {
    if (requested != null) {
      return requested;
    }
    return fallback != null ? fallback : EnglishLevel.A2;
  }

  private NpcEmployeeResponse resolveNpc(Long npcId, String npcCode) {
    if (npcId != null) {
      return npcDirectoryService.getById(npcId);
    }
    if (npcCode != null && !npcCode.isBlank()) {
      return npcDirectoryService.getByCode(npcCode.trim());
    }
    throw new DomainException(ErrorCode.NPC_IDENTIFIER_REQUIRED);
  }

  private ScenarioResponse resolveOpeningScenario(
      Long buildingId, EnglishLevel level, DialogueMode mode, String scenarioCode) {
    if (scenarioCode != null && !scenarioCode.isBlank()) {
      return learningService.getScenarioByCode(scenarioCode.trim());
    }
    if (mode != DialogueMode.SCENARIO) {
      return null;
    }
    List<ScenarioResponse> buildingScenarios = learningService.listScenariosByBuilding(buildingId);
    return buildingScenarios.stream()
        .filter(s -> s.englishLevel() == level)
        .findFirst()
        .orElse(buildingScenarios.isEmpty() ? null : buildingScenarios.get(0));
  }

  private ScenarioResponse resolveScenarioForTurn(
      String scenarioCode, Optional<LearningSessionResponse> activeSession) {
    if (scenarioCode != null && !scenarioCode.isBlank()) {
      return learningService.getScenarioByCode(scenarioCode.trim());
    }
    return activeSession
        .map(session -> learningService.getScenarioById(session.scenarioId()))
        .orElse(null);
  }

  private LlmTurnRequest buildLlmTurnRequest(
      NpcPromptProfileResponse profile,
      Long playerId,
      EnglishLevel level,
      DialogueMode mode,
      ScenarioResponse scenario,
      List<ConversationMessageResponse> historyBefore,
      String playerMessage) {
    List<KnowledgeEntryResponse> knowledge =
        conversationService.loadEffectiveKnowledge(
            profile.npcId(), profile.roleId(), profile.buildingId());
    List<AllowedActionResponse> allowedActions =
        conversationService.loadAllowedActions(profile.roleId());
    List<MemoryItemResponse> memories =
        conversationService.loadActiveMemories(profile.npcId(), playerId);
    List<String> objectiveDescriptions =
        scenario != null
            ? scenario.objectives().stream()
                .map(o -> o.objectiveCode() + ": " + o.description())
                .toList()
            : List.of();
    return new LlmTurnRequest(
        profile.name(),
        profile.roleName(),
        profile.roleSystemPrompt(),
        profile.personality(),
        profile.backstory(),
        level,
        mode,
        scenario != null ? scenario.title() : null,
        objectiveDescriptions,
        knowledge,
        allowedActions,
        memories,
        historyBefore,
        playerMessage.trim());
  }

  private ConversationMessageResponse persistReplyAndFeedback(
      Long conversationId,
      Long playerId,
      ConversationMessageResponse playerMsg,
      Optional<LearningSessionResponse> activeSession,
      LlmTurnResponse aiReply) {
    String compactFeedback =
        aiReply.grammarFeedback() != null && aiReply.grammarFeedback().hasError()
            ? aiReply.grammarFeedback().correctedText()
            : null;
    String primarySuggestion =
        aiReply.suggestedResponses() != null && !aiReply.suggestedResponses().isEmpty()
            ? aiReply.suggestedResponses().get(0)
            : null;

    ConversationMessageResponse npcMsg =
        conversationService.recordNpcMessage(
            conversationId,
            playerId,
            aiReply.reply(),
            aiReply.translatedContent(),
            compactFeedback,
            primarySuggestion);

    if (activeSession.isPresent()
        && aiReply.grammarFeedback() != null
        && aiReply.grammarFeedback().hasError()) {
      learningService.recordFeedback(
          new RecordFeedbackRequest(
              activeSession.get().id(),
              playerId,
              playerMsg.id(),
              LearningFeedbackType.GRAMMAR,
              playerMsg.content(),
              aiReply.grammarFeedback().correctedText(),
              aiReply.grammarFeedback().explanation(),
              primarySuggestion,
              null));
    }
    return npcMsg;
  }

  private void recordLearnedVocabularyMemory(
      Long npcId, Long playerId, List<String> matchedVocabulary) {
    if (matchedVocabulary == null || matchedVocabulary.isEmpty()) {
      return;
    }
    String terms = matchedVocabulary.stream().limit(3).collect(Collectors.joining(", "));
    conversationService.recordMemory(
        npcId,
        playerId,
        MemoryType.LEARNING,
        "Practiced shop vocabulary: " + terms,
        DEFAULT_MEMORY_IMPORTANCE);
  }

  private OpeningLines buildOpeningLines(
      NpcEmployeeResponse npc, ScenarioResponse scenario, DialogueMode mode) {
    if (mode == DialogueMode.FREE_TALK) {
      return new OpeningLines(
          "Hi! I'm "
              + npc.name()
              + " ("
              + npc.roleName()
              + "). Feel free to chat about anything or ask about our menu and services!",
          "Chào bạn! Mình là "
              + npc.name()
              + " ("
              + npc.roleName()
              + "). Cứ thoải mái trò chuyện tự do hoặc hỏi về sản phẩm/dịch vụ của quán nhé!",
          List.of("Hi! How is your shift going today?", "What do you recommend here?"));
    }
    String topicSuffix = scenario != null ? " Today's topic: " + scenario.title() + "." : "";
    return new OpeningLines(
        "Welcome! I'm " + npc.name() + ". How can I help you today?",
        "Chào mừng bạn! Mình là "
            + npc.name()
            + ". Hôm nay mình có thể giúp gì cho bạn?"
            + topicSuffix,
        List.of(
            "Hi! Could you recommend something popular?",
            "Hello! I'd like to ask about your prices."));
  }

  private record OpeningLines(String en, String vi, List<String> suggestions) {}
}
