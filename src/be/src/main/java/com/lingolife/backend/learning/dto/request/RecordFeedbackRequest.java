package com.lingolife.backend.learning.dto.request;

import com.lingolife.backend.learning.enums.LearningFeedbackType;

public record RecordFeedbackRequest(
    Long learningSessionId,
    Long playerId,
    Long messageId,
    LearningFeedbackType feedbackType,
    String originalText,
    String correctedText,
    String explanation,
    String suggestedResponse,
    Integer score) {}
