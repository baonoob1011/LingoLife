package com.lingolife.backend.conversation.service;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.dto.request.LlmCoachRequest;
import com.lingolife.backend.conversation.dto.request.LlmTurnRequest;
import com.lingolife.backend.conversation.dto.response.AllowedActionResponse;
import com.lingolife.backend.conversation.dto.response.ConversationMessageResponse;
import com.lingolife.backend.conversation.dto.response.ConversationSummaryResponse;
import com.lingolife.backend.conversation.dto.response.KnowledgeEntryResponse;
import com.lingolife.backend.conversation.dto.response.LlmCoachResponse;
import com.lingolife.backend.conversation.dto.response.LlmTurnResponse;
import com.lingolife.backend.conversation.dto.response.MemoryItemResponse;
import com.lingolife.backend.conversation.enums.MemoryType;
import java.util.List;

/** Public service contract for NPC conversations, grounded knowledge, memory and LLM execution. */
public interface ConversationService {
  ConversationSummaryResponse openConversation(Long npcId, Long playerId, EnglishLevel level);

  ConversationSummaryResponse getConversation(Long conversationId, Long playerId);

  List<ConversationMessageResponse> listRecentMessages(Long conversationId, Long playerId);

  List<ConversationMessageResponse> listAllMessages(Long conversationId, Long playerId);

  ConversationMessageResponse recordPlayerMessage(
      Long conversationId, Long playerId, String content);

  ConversationMessageResponse recordNpcMessage(
      Long conversationId,
      Long playerId,
      String content,
      String translatedContent,
      String grammarFeedback,
      String suggestedResponse);

  ConversationSummaryResponse endConversation(Long conversationId, Long playerId, String summary);

  List<KnowledgeEntryResponse> loadEffectiveKnowledge(Long npcId, Long roleId, Long buildingId);

  List<AllowedActionResponse> loadAllowedActions(Long roleId);

  List<MemoryItemResponse> loadActiveMemories(Long npcId, Long playerId);

  void recordMemory(
      Long npcId, Long playerId, MemoryType memoryType, String content, short importance);

  void enforceRateLimit(Long playerId);

  LlmTurnResponse generateNpcReply(LlmTurnRequest context);

  LlmCoachResponse generateCoachReply(LlmCoachRequest context);
}
