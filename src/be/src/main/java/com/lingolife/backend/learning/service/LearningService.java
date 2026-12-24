package com.lingolife.backend.learning.service;

import com.lingolife.backend.learning.dto.request.RecordFeedbackRequest;
import com.lingolife.backend.learning.dto.response.LearningFeedbackResponse;
import com.lingolife.backend.learning.dto.response.LearningSessionResponse;
import com.lingolife.backend.learning.dto.response.LearningSessionSummaryResponse;
import com.lingolife.backend.learning.dto.response.ScenarioResponse;
import java.util.List;
import java.util.Optional;

/** Public service contract for learning scenarios, sessions, feedback and player history. */
public interface LearningService {
  List<ScenarioResponse> listScenariosByBuilding(Long buildingId);

  List<ScenarioResponse> listScenariosByRole(Long roleId);

  ScenarioResponse getScenarioByCode(String scenarioCode);

  ScenarioResponse getScenarioById(Long scenarioId);

  LearningSessionResponse startSession(Long playerId, Long scenarioId, Long conversationId);

  Optional<LearningSessionResponse> findSessionByConversation(Long conversationId, Long playerId);

  LearningFeedbackResponse recordFeedback(RecordFeedbackRequest command);

  LearningSessionSummaryResponse completeSession(
      Long sessionId, Long playerId, Integer score, boolean abandoned);

  LearningSessionSummaryResponse getSessionSummary(Long sessionId, Long playerId);

  List<LearningSessionResponse> listPlayerHistory(Long playerId);
}
