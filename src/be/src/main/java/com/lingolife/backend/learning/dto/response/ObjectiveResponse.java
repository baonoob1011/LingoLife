package com.lingolife.backend.learning.dto.response;

import com.lingolife.backend.learning.enums.LearningObjectiveType;

public record ObjectiveResponse(
    Long id,
    String objectiveCode,
    String description,
    LearningObjectiveType objectiveType,
    boolean required,
    int sequenceNumber) {}
