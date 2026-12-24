package com.lingolife.backend.conversation.dto.response;

import com.lingolife.backend.conversation.enums.MessageSender;
import java.time.Instant;

public record ConversationMessageResponse(
    Long id,
    Long conversationId,
    MessageSender sender,
    String content,
    String translatedContent,
    String grammarFeedback,
    String suggestedResponse,
    int sequenceNumber,
    Instant createdAt) {}
