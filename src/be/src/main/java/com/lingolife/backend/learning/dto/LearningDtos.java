package com.lingolife.backend.learning.dto;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.learning.enums.LearningDifficulty;
import com.lingolife.backend.learning.enums.LearningFeedbackType;
import com.lingolife.backend.learning.enums.LearningObjectiveType;
import com.lingolife.backend.learning.enums.LearningSessionStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Public DTO contracts for the reusable learning module. */
public final class LearningDtos {
  private LearningDtos() {}

  public record ObjectiveDto(
      Long id,
      String objectiveCode,
      String description,
      LearningObjectiveType objectiveType,
      boolean required,
      int sequenceNumber) {}

  public record ScenarioDto(
      Long id,
      Long roleId,
      Long buildingId,
      String scenarioCode,
      String title,
      String description,
      EnglishLevel englishLevel,
      LearningDifficulty difficulty,
      List<ObjectiveDto> objectives) {}

  public record LearningFeedbackDto(
      Long id,
      Long messageId,
      LearningFeedbackType feedbackType,
      String originalText,
      String correctedText,
      String explanation,
      String suggestedResponse,
      Integer score,
      Instant createdAt) {}

  public record LearningSessionDto(
      UUID id,
      UUID playerId,
      Long scenarioId,
      String scenarioCode,
      String scenarioTitle,
      UUID conversationId,
      LearningSessionStatus status,
      Integer score,
      Instant startedAt,
      Instant completedAt) {}

  public record LearningSessionSummaryDto(
      LearningSessionDto session,
      List<ObjectiveDto> objectives,
      List<LearningFeedbackDto> feedbackItems) {}

  public record RecordFeedbackCommand(
      UUID learningSessionId,
      UUID playerId,
      Long messageId,
      LearningFeedbackType feedbackType,
      String originalText,
      String correctedText,
      String explanation,
      String suggestedResponse,
      Integer score) {}
}
