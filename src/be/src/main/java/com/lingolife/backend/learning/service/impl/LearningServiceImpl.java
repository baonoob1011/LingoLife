package com.lingolife.backend.learning.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.DomainException;
import com.lingolife.backend.learning.dto.LearningDtos.LearningFeedbackDto;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionDto;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionSummaryDto;
import com.lingolife.backend.learning.dto.LearningDtos.ObjectiveDto;
import com.lingolife.backend.learning.dto.LearningDtos.RecordFeedbackCommand;
import com.lingolife.backend.learning.dto.LearningDtos.ScenarioDto;
import com.lingolife.backend.learning.entity.NpcLearningFeedback;
import com.lingolife.backend.learning.entity.NpcLearningScenario;
import com.lingolife.backend.learning.entity.NpcLearningSession;
import com.lingolife.backend.learning.enums.LearningFeedbackType;
import com.lingolife.backend.learning.enums.LearningSessionStatus;
import com.lingolife.backend.learning.mapper.LearningMapper;
import com.lingolife.backend.learning.repository.NpcLearningFeedbackRepository;
import com.lingolife.backend.learning.repository.NpcLearningObjectiveRepository;
import com.lingolife.backend.learning.repository.NpcLearningScenarioRepository;
import com.lingolife.backend.learning.repository.NpcLearningSessionRepository;
import com.lingolife.backend.learning.service.LearningService;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class LearningServiceImpl implements LearningService {
  private final NpcLearningScenarioRepository scenarioRepository;
  private final NpcLearningObjectiveRepository objectiveRepository;
  private final NpcLearningSessionRepository sessionRepository;
  private final NpcLearningFeedbackRepository feedbackRepository;
  private final LearningMapper learningMapper;

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = "learningScenariosByBuilding", key = "#buildingId")
  public List<ScenarioDto> listScenariosByBuilding(Long buildingId) {
    List<NpcLearningScenario> scenarios =
        scenarioRepository.findByBuildingIdAndActiveTrueOrderByIdAsc(buildingId);
    return attachObjectives(scenarios);
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = "learningScenariosByRole", key = "#roleId")
  public List<ScenarioDto> listScenariosByRole(Long roleId) {
    List<NpcLearningScenario> scenarios =
        scenarioRepository.findByRoleIdAndActiveTrueOrderByIdAsc(roleId);
    return attachObjectives(scenarios);
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = "learningScenarioByCode", key = "#scenarioCode")
  public ScenarioDto getScenarioByCode(String scenarioCode) {
    NpcLearningScenario scenario =
        scenarioRepository
            .findByScenarioCodeAndActiveTrue(scenarioCode)
            .orElseThrow(() -> new DomainException(ErrorCode.SCENARIO_NOT_FOUND));
    return toScenarioDto(scenario, loadObjectives(scenario.getId()));
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = "learningScenarioById", key = "#scenarioId")
  public ScenarioDto getScenarioById(Long scenarioId) {
    NpcLearningScenario scenario =
        scenarioRepository
            .findByIdAndActiveTrue(scenarioId)
            .orElseThrow(() -> new DomainException(ErrorCode.SCENARIO_NOT_FOUND));
    return toScenarioDto(scenario, loadObjectives(scenario.getId()));
  }

  @Override
  public LearningSessionDto startSession(UUID playerId, Long scenarioId, UUID conversationId) {
    NpcLearningScenario scenario =
        scenarioRepository
            .findByIdAndActiveTrue(scenarioId)
            .orElseThrow(() -> new DomainException(ErrorCode.SCENARIO_NOT_FOUND));
    NpcLearningSession session = new NpcLearningSession(playerId, scenario, conversationId);
    NpcLearningSession saved = sessionRepository.save(session);
    return learningMapper.toSessionDto(saved);
  }

  @Override
  @Transactional(readOnly = true)
  public Optional<LearningSessionDto> findSessionByConversation(
      UUID conversationId, UUID playerId) {
    return sessionRepository
        .findByConversationIdAndPlayerId(conversationId, playerId)
        .map(learningMapper::toSessionDto);
  }

  @Override
  public LearningFeedbackDto recordFeedback(RecordFeedbackCommand command) {
    if (command.feedbackType() == LearningFeedbackType.PRONUNCIATION && command.score() == null) {
      throw new DomainException(ErrorCode.PRONUNCIATION_SCORE_REQUIRED);
    }
    NpcLearningSession session =
        sessionRepository
            .findByIdAndPlayerId(command.learningSessionId(), command.playerId())
            .orElseThrow(() -> new DomainException(ErrorCode.LEARNING_SESSION_NOT_FOUND));
    NpcLearningFeedback feedback =
        new NpcLearningFeedback(
            session,
            command.messageId(),
            command.feedbackType(),
            command.originalText(),
            command.correctedText(),
            command.explanation(),
            command.suggestedResponse(),
            clampScore(command.score()));
    return learningMapper.toFeedbackDto(feedbackRepository.save(feedback));
  }

  @Override
  public LearningSessionSummaryDto completeSession(
      UUID sessionId, UUID playerId, Integer score, boolean abandoned) {
    NpcLearningSession session =
        sessionRepository
            .findByIdAndPlayerId(sessionId, playerId)
            .orElseThrow(() -> new DomainException(ErrorCode.LEARNING_SESSION_NOT_FOUND));
    if (session.getStatus() == LearningSessionStatus.IN_PROGRESS) {
      session.setStatus(
          abandoned ? LearningSessionStatus.ABANDONED : LearningSessionStatus.COMPLETED);
      session.setCompletedAt(Instant.now());
      if (score != null) {
        session.setScore(clampScore(score));
      }
      sessionRepository.save(session);
    }
    return buildSummary(session);
  }

  @Override
  @Transactional(readOnly = true)
  public LearningSessionSummaryDto getSessionSummary(UUID sessionId, UUID playerId) {
    NpcLearningSession session =
        sessionRepository
            .findByIdAndPlayerId(sessionId, playerId)
            .orElseThrow(() -> new DomainException(ErrorCode.LEARNING_SESSION_NOT_FOUND));
    return buildSummary(session);
  }

  @Override
  @Transactional(readOnly = true)
  public List<LearningSessionDto> listPlayerHistory(UUID playerId) {
    return sessionRepository.findTop25ByPlayerIdOrderByStartedAtDesc(playerId).stream()
        .map(learningMapper::toSessionDto)
        .toList();
  }

  private List<ScenarioDto> attachObjectives(List<NpcLearningScenario> scenarios) {
    if (scenarios.isEmpty()) {
      return List.of();
    }
    List<Long> ids = scenarios.stream().map(NpcLearningScenario::getId).toList();
    Map<Long, List<ObjectiveDto>> byScenario =
        objectiveRepository.findByScenarioIdInOrderByScenarioIdAscSequenceNumberAsc(ids).stream()
            .collect(
                Collectors.groupingBy(
                    o -> o.getScenario().getId(),
                    Collectors.mapping(learningMapper::toObjectiveDto, Collectors.toList())));
    return scenarios.stream()
        .map(s -> toScenarioDto(s, byScenario.getOrDefault(s.getId(), Collections.emptyList())))
        .toList();
  }

  private List<ObjectiveDto> loadObjectives(Long scenarioId) {
    return objectiveRepository.findByScenarioIdOrderBySequenceNumberAsc(scenarioId).stream()
        .map(learningMapper::toObjectiveDto)
        .toList();
  }

  private LearningSessionSummaryDto buildSummary(NpcLearningSession session) {
    List<ObjectiveDto> objectives = loadObjectives(session.getScenario().getId());
    List<LearningFeedbackDto> feedback =
        feedbackRepository.findByLearningSessionIdOrderByCreatedAtAsc(session.getId()).stream()
            .map(learningMapper::toFeedbackDto)
            .toList();
    return new LearningSessionSummaryDto(
        learningMapper.toSessionDto(session), objectives, feedback);
  }

  private ScenarioDto toScenarioDto(NpcLearningScenario s, List<ObjectiveDto> objectives) {
    return new ScenarioDto(
        s.getId(),
        s.getRoleId(),
        s.getBuildingId(),
        s.getScenarioCode(),
        s.getTitle(),
        s.getDescription(),
        s.getEnglishLevel(),
        s.getDifficulty(),
        objectives);
  }

  private Integer clampScore(Integer raw) {
    if (raw == null) {
      return null;
    }
    return Math.max(0, Math.min(100, raw));
  }
}
