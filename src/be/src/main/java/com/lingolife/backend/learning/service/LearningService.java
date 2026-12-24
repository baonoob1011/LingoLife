package com.lingolife.backend.learning.service;

import com.lingolife.backend.learning.dto.LearningDtos.LearningFeedbackDto;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionDto;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionSummaryDto;
import com.lingolife.backend.learning.dto.LearningDtos.RecordFeedbackCommand;
import com.lingolife.backend.learning.dto.LearningDtos.ScenarioDto;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Public service contract for learning scenarios, sessions, feedback and player history. */
public interface LearningService {
  List<ScenarioDto> listScenariosByBuilding(Long buildingId);

  List<ScenarioDto> listScenariosByRole(Long roleId);

  ScenarioDto getScenarioByCode(String scenarioCode);

  ScenarioDto getScenarioById(Long scenarioId);

  LearningSessionDto startSession(UUID playerId, Long scenarioId, UUID conversationId);

  Optional<LearningSessionDto> findSessionByConversation(UUID conversationId, UUID playerId);

  LearningFeedbackDto recordFeedback(RecordFeedbackCommand command);

  LearningSessionSummaryDto completeSession(
      UUID sessionId, UUID playerId, Integer score, boolean abandoned);

  LearningSessionSummaryDto getSessionSummary(UUID sessionId, UUID playerId);

  List<LearningSessionDto> listPlayerHistory(UUID playerId);
}
