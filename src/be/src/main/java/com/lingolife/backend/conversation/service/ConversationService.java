package com.lingolife.backend.conversation.service;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.dto.ConversationDtos.AllowedActionDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.ConversationMessageDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.ConversationSummaryDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.KnowledgeEntryDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmCoachContext;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmCoachReply;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnContext;
import com.lingolife.backend.conversation.dto.ConversationDtos.LlmTurnReply;
import com.lingolife.backend.conversation.dto.ConversationDtos.MemoryItemDto;
import com.lingolife.backend.conversation.enums.MemoryType;
import java.util.List;
import java.util.UUID;

/** Public service contract for NPC conversations, grounded knowledge, memory and LLM execution. */
public interface ConversationService {
  ConversationSummaryDto openConversation(Long npcId, UUID playerId, EnglishLevel level);

  ConversationSummaryDto getConversation(UUID conversationId, UUID playerId);

  List<ConversationMessageDto> listRecentMessages(UUID conversationId, UUID playerId);

  List<ConversationMessageDto> listAllMessages(UUID conversationId, UUID playerId);

  ConversationMessageDto recordPlayerMessage(UUID conversationId, UUID playerId, String content);

  ConversationMessageDto recordNpcMessage(
      UUID conversationId,
      UUID playerId,
      String content,
      String translatedContent,
      String grammarFeedback,
      String suggestedResponse);

  ConversationSummaryDto endConversation(UUID conversationId, UUID playerId, String summary);

  List<KnowledgeEntryDto> loadEffectiveKnowledge(Long npcId, Long roleId, Long buildingId);

  List<AllowedActionDto> loadAllowedActions(Long roleId);

  List<MemoryItemDto> loadActiveMemories(Long npcId, UUID playerId);

  void recordMemory(
      Long npcId, UUID playerId, MemoryType memoryType, String content, short importance);

  void enforceRateLimit(UUID playerId);

  LlmTurnReply generateNpcReply(LlmTurnContext context);

  LlmCoachReply generateCoachReply(LlmCoachContext context);
}
