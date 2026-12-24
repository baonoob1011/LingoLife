package com.lingolife.backend.learning.dto.response;

import com.lingolife.backend.learning.enums.LearningFeedbackType;
import java.time.Instant;

public record LearningFeedbackResponse(
    Long id,
    Long messageId,
    LearningFeedbackType feedbackType,
    String originalText,
    String correctedText,
    String explanation,
    String suggestedResponse,
    Integer score,
    Instant createdAt) {}
