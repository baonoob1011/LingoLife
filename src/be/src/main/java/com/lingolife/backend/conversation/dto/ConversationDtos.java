package com.lingolife.backend.conversation.dto;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.enums.ConversationStatus;
import com.lingolife.backend.conversation.enums.DialogueMode;
import com.lingolife.backend.conversation.enums.MemoryType;
import com.lingolife.backend.conversation.enums.MessageSender;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Public DTO contracts for the conversation module and LLM gateway. */
public final class ConversationDtos {
  private ConversationDtos() {}

  public record ConversationSummaryDto(
      UUID id,
      Long npcId,
      UUID playerId,
      ConversationStatus status,
      EnglishLevel englishLevel,
      String summary,
      Instant startedAt,
      Instant endedAt,
      Instant lastActivityAt) {}

  public record ConversationMessageDto(
      Long id,
      UUID conversationId,
      MessageSender sender,
      String content,
      String translatedContent,
      String grammarFeedback,
      String suggestedResponse,
      int sequenceNumber,
      Instant createdAt) {}

  public record KnowledgeEntryDto(Long id, String topic, String content, int priority) {}

  public record AllowedActionDto(
      Long id,
      String actionCode,
      String actionName,
      String description,
      JsonNode parametersSchema,
      boolean requiresConfirmation) {}

  public record MemoryItemDto(
      Long id, MemoryType memoryType, String memoryContent, short importance) {}

  public record GrammarCorrectionDto(
      boolean hasError, String originalText, String correctedText, String explanation) {}

  public record ActionInvocationDto(String actionCode, Map<String, Object> parameters) {}

  public record LlmTurnContext(
      String npcName,
      String roleName,
      String roleSystemPrompt,
      String personality,
      String backstory,
      EnglishLevel englishLevel,
      DialogueMode mode,
      String scenarioTitle,
      List<String> scenarioObjectives,
      List<KnowledgeEntryDto> knowledge,
      List<AllowedActionDto> allowedActions,
      List<MemoryItemDto> memories,
      List<ConversationMessageDto> recentMessages,
      String playerMessage) {}

  public record LlmTurnReply(
      String reply,
      String translatedContent,
      List<String> suggestedResponses,
      GrammarCorrectionDto grammarFeedback,
      ActionInvocationDto action,
      List<String> completedObjectiveCodes,
      List<String> matchedVocabulary,
      String provider) {}

  public record LlmCoachContext(
      String shopContext,
      EnglishLevel englishLevel,
      List<ConversationMessageDto> recentMessages,
      String question) {}

  public record LlmCoachReply(
      String answerVi,
      String naturalExampleEn,
      String pronunciationTip,
      String suggestedVocabWord,
      String suggestedVocabMeaningVi,
      String provider) {}
}
