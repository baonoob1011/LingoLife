package com.lingolife.backend.conversation.dto.request;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.dto.response.AllowedActionResponse;
import com.lingolife.backend.conversation.dto.response.ConversationMessageResponse;
import com.lingolife.backend.conversation.dto.response.KnowledgeEntryResponse;
import com.lingolife.backend.conversation.dto.response.MemoryItemResponse;
import com.lingolife.backend.conversation.enums.DialogueMode;
import java.util.List;

public record LlmTurnRequest(
    String npcName,
    String roleName,
    String roleSystemPrompt,
    String personality,
    String backstory,
    EnglishLevel englishLevel,
    DialogueMode mode,
    String scenarioTitle,
    List<String> scenarioObjectives,
    List<KnowledgeEntryResponse> knowledge,
    List<AllowedActionResponse> allowedActions,
    List<MemoryItemResponse> memories,
    List<ConversationMessageResponse> recentMessages,
    String playerMessage) {}
