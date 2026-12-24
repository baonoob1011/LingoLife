package com.lingolife.backend.conversation.dto.request;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.dto.response.ConversationMessageResponse;
import java.util.List;

public record LlmCoachRequest(
    String shopContext,
    EnglishLevel englishLevel,
    List<ConversationMessageResponse> recentMessages,
    String question) {}
