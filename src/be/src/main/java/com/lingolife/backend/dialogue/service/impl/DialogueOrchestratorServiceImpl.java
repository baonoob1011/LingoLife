package com.lingolife.backend.dialogue.service.impl;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.DomainException;
import com.lingolife.backend.conversation.dto.ConversationDtos.AllowedActionDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.ConversationMessageDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.ConversationSummaryDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.KnowledgeEntryDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmCoachContext;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmCoachReply;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnContext;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnReply;
import com.lingolife.backend.conversation.dto.ConversationDtos.MemoryItemDto;
import com.lingolife.backend.conversation.enums.ConversationStatus;
import com.lingolife.backend.conversation.enums.DialogueMode;
import com.lingolife.backend.conversation.enums.MemoryType;
import com.lingolife.backend.conversation.enums.MessageSender;
import com.lingolife.backend.conversation.service.ConversationService;
import com.lingolife.backend.dialogue.dto.DialogueDtos.AskCoachRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.CoachAnswerResponse;
import com.lingolife.backend.dialogue.dto.DialogueDtos.DialogueExitSummaryResponse;
import com.lingolife.backend.dialogue.dto.DialogueDtos.DialogueTurnResponse;
import com.lingolife.backend.dialogue.dto.DialogueDtos.EndDialogueRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.SendDialogueMessageRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.StartDialogueRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.StartDialogueResponse;
import com.lingolife.backend.dialogue.service.DialogueOrchestratorService;
import com.lingolife.backend.learning.dto.LearningDtos.LearningFeedbackDto;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionDto;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionSummaryDto;
import com.lingolife.backend.learning.dto.LearningDtos.RecordFeedbackCommand;
import com.lingolife.backend.learning.dto.LearningDtos.ScenarioDto;
import com.lingolife.backend.learning.enums.LearningFeedbackType;
import com.lingolife.backend.learning.service.LearningService;
import com.lingolife.backend.npc.dto.NpcEmployeeDto;
import com.lingolife.backend.npc.dto.NpcPromptProfileDto;
import com.lingolife.backend.npc.service.NpcDirectoryService;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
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
    NpcEmployeeDto npc = resolveNpc(request.npcId(), request.npcCode());
    EnglishLevel level = resolveLevel(request.englishLevel(), null);
    ScenarioDto scenario =
        resolveOpeningScenario(npc.buildingId(), level, mode, request.scenarioCode());

    ConversationSummaryDto conv =
        conversationService.openConversation(npc.id(), request.playerId(), level);
    LearningSessionDto session =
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
  public DialogueTurnResponse sendMessage(UUID conversationId, SendDialogueMessageRequest request) {
    DialogueMode mode = validateConversationMode(request.mode());
    ConversationSummaryDto conversation =
        requireActiveConversation(conversationId, request.playerId());
    // Enforce per-player rate limit AFTER verifying ACTIVE state and BEFORE persisting messages
    conversationService.enforceRateLimit(request.playerId());

    NpcPromptProfileDto profile = npcDirectoryService.getPromptProfile(conversation.npcId());
    EnglishLevel level = resolveLevel(request.englishLevel(), conversation.englishLevel());
    Optional<LearningSessionDto> activeSession =
        learningService.findSessionByConversation(conversationId, request.playerId());
    ScenarioDto scenario = resolveScenarioForTurn(request.scenarioCode(), activeSession);

    List<ConversationMessageDto> historyBefore =
        conversationService.listRecentMessages(conversationId, request.playerId());
    ConversationMessageDto playerMsg =
        conversationService.recordPlayerMessage(
            conversationId, request.playerId(), request.message());

    LlmTurnContext llmContext =
        buildLlmTurnContext(
            profile, request.playerId(), level, mode, scenario, historyBefore, request.message());
    LlmTurnReply aiReply = conversationService.generateNpcReply(llmContext);

    ConversationMessageDto npcMsg =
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
  public CoachAnswerResponse askCoach(UUID conversationId, AskCoachRequest request) {
    ConversationSummaryDto conversation =
        conversationService.getConversation(conversationId, request.playerId());
    conversationService.enforceRateLimit(request.playerId());

    NpcPromptProfileDto profile = npcDirectoryService.getPromptProfile(conversation.npcId());
    EnglishLevel level = resolveLevel(request.englishLevel(), conversation.englishLevel());
    List<ConversationMessageDto> recent =
        conversationService.listRecentMessages(conversationId, request.playerId());
    String shopContext =
        conversationService
            .loadEffectiveKnowledge(profile.npcId(), profile.roleId(), profile.buildingId())
            .stream()
            .map(k -> k.topic() + ": " + k.content())
            .collect(Collectors.joining("\n"));

    LlmCoachReply answer =
        conversationService.generateCoachReply(
            new LlmCoachContext(shopContext, level, recent, request.question().trim()));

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
  public DialogueExitSummaryResponse endDialogue(UUID conversationId, EndDialogueRequest request) {
    ConversationSummaryDto conversation =
        conversationService.getConversation(conversationId, request.playerId());
    NpcEmployeeDto npc = npcDirectoryService.getById(conversation.npcId());
    List<String> playerSentences =
        conversationService.listAllMessages(conversationId, request.playerId()).stream()
            .filter(m -> m.sender() == MessageSender.PLAYER)
            .map(ConversationMessageDto::content)
            .toList();

    String summaryText =
        playerSentences.isEmpty()
            ? "Visited " + npc.name() + " without completing dialogue turns."
            : "Completed " + playerSentences.size() + " turns with " + npc.name() + ".";
    conversationService.endConversation(conversationId, request.playerId(), summaryText);

    Optional<LearningSessionDto> activeSession =
        learningService.findSessionByConversation(conversationId, request.playerId());
    UUID learningSessionId = null;
    List<LearningFeedbackDto> feedbackItems = List.of();
    if (activeSession.isPresent()) {
      learningSessionId = activeSession.get().id();
      LearningSessionSummaryDto sessionSummary =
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

  private ConversationSummaryDto requireActiveConversation(UUID conversationId, UUID playerId) {
    ConversationSummaryDto conversation =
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

  private NpcEmployeeDto resolveNpc(Long npcId, String npcCode) {
    if (npcId != null) {
      return npcDirectoryService.getById(npcId);
    }
    if (npcCode != null && !npcCode.isBlank()) {
      return npcDirectoryService.getByCode(npcCode.trim());
    }
    throw new DomainException(ErrorCode.NPC_IDENTIFIER_REQUIRED);
  }

  private ScenarioDto resolveOpeningScenario(
      Long buildingId, EnglishLevel level, DialogueMode mode, String scenarioCode) {
    if (scenarioCode != null && !scenarioCode.isBlank()) {
      return learningService.getScenarioByCode(scenarioCode.trim());
    }
    if (mode != DialogueMode.SCENARIO) {
      return null;
    }
    List<ScenarioDto> buildingScenarios = learningService.listScenariosByBuilding(buildingId);
    return buildingScenarios.stream()
        .filter(s -> s.englishLevel() == level)
        .findFirst()
        .orElse(buildingScenarios.isEmpty() ? null : buildingScenarios.get(0));
  }

  private ScenarioDto resolveScenarioForTurn(
      String scenarioCode, Optional<LearningSessionDto> activeSession) {
    if (scenarioCode != null && !scenarioCode.isBlank()) {
      return learningService.getScenarioByCode(scenarioCode.trim());
    }
    return activeSession
        .map(session -> learningService.getScenarioById(session.scenarioId()))
        .orElse(null);
  }

  private LlmTurnContext buildLlmTurnContext(
      NpcPromptProfileDto profile,
      UUID playerId,
      EnglishLevel level,
      DialogueMode mode,
      ScenarioDto scenario,
      List<ConversationMessageDto> historyBefore,
      String playerMessage) {
    List<KnowledgeEntryDto> knowledge =
        conversationService.loadEffectiveKnowledge(
            profile.npcId(), profile.roleId(), profile.buildingId());
    List<AllowedActionDto> allowedActions =
        conversationService.loadAllowedActions(profile.roleId());
    List<MemoryItemDto> memories =
        conversationService.loadActiveMemories(profile.npcId(), playerId);
    List<String> objectiveDescriptions =
        scenario != null
            ? scenario.objectives().stream()
                .map(o -> o.objectiveCode() + ": " + o.description())
                .toList()
            : List.of();
    return new LlmTurnContext(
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

  private ConversationMessageDto persistReplyAndFeedback(
      UUID conversationId,
      UUID playerId,
      ConversationMessageDto playerMsg,
      Optional<LearningSessionDto> activeSession,
      LlmTurnReply aiReply) {
    String compactFeedback =
        aiReply.grammarFeedback() != null && aiReply.grammarFeedback().hasError()
            ? aiReply.grammarFeedback().correctedText()
            : null;
    String primarySuggestion =
        aiReply.suggestedResponses() != null && !aiReply.suggestedResponses().isEmpty()
            ? aiReply.suggestedResponses().get(0)
            : null;

    ConversationMessageDto npcMsg =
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
          new RecordFeedbackCommand(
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
      Long npcId, UUID playerId, List<String> matchedVocabulary) {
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
      NpcEmployeeDto npc, ScenarioDto scenario, DialogueMode mode) {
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
