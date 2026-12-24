package com.lingolife.backend.learning.mapper;

import com.lingolife.backend.learning.dto.response.LearningFeedbackResponse;
import com.lingolife.backend.learning.dto.response.LearningSessionResponse;
import com.lingolife.backend.learning.dto.response.ObjectiveResponse;
import com.lingolife.backend.learning.entity.NpcLearningFeedback;
import com.lingolife.backend.learning.entity.NpcLearningObjective;
import com.lingolife.backend.learning.entity.NpcLearningSession;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface LearningMapper {
  ObjectiveResponse toObjectiveDto(NpcLearningObjective entity);

  LearningFeedbackResponse toFeedbackDto(NpcLearningFeedback entity);

  @Mapping(target = "scenarioId", source = "scenario.id")
  @Mapping(target = "scenarioCode", source = "scenario.scenarioCode")
  @Mapping(target = "scenarioTitle", source = "scenario.title")
  LearningSessionResponse toSessionDto(NpcLearningSession entity);
}
