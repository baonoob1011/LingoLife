package com.lingolife.backend.learning.dto.response;

import com.lingolife.backend.learning.enums.LearningSessionStatus;
import java.time.Instant;

public record LearningSessionResponse(
    Long id,
    Long playerId,
    Long scenarioId,
    String scenarioCode,
    String scenarioTitle,
    Long conversationId,
    LearningSessionStatus status,
    Integer score,
    Instant startedAt,
    Instant completedAt) {}
