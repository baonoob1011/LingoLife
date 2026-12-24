package com.lingolife.backend.conversation.dto.response;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.enums.ConversationStatus;
import java.time.Instant;

public record ConversationSummaryResponse(
    Long id,
    Long npcId,
    Long playerId,
    ConversationStatus status,
    EnglishLevel englishLevel,
    String summary,
    Instant startedAt,
    Instant endedAt,
    Instant lastActivityAt) {}
