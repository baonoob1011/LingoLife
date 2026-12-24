package com.lingolife.backend.learning.dto.response;

import java.util.List;

public record LearningSessionSummaryResponse(
    LearningSessionResponse session,
    List<ObjectiveResponse> objectives,
    List<LearningFeedbackResponse> feedbackItems) {}
