package com.lingolife.backend.learning.mapper;

import com.lingolife.backend.learning.dto.LearningDtos.LearningFeedbackDto;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionDto;
import com.lingolife.backend.learning.dto.LearningDtos.ObjectiveDto;
import com.lingolife.backend.learning.entity.NpcLearningFeedback;
import com.lingolife.backend.learning.entity.NpcLearningObjective;
import com.lingolife.backend.learning.entity.NpcLearningSession;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface LearningMapper {
  ObjectiveDto toObjectiveDto(NpcLearningObjective entity);

  LearningFeedbackDto toFeedbackDto(NpcLearningFeedback entity);

  @Mapping(target = "scenarioId", source = "scenario.id")
  @Mapping(target = "scenarioCode", source = "scenario.scenarioCode")
  @Mapping(target = "scenarioTitle", source = "scenario.title")
  LearningSessionDto toSessionDto(NpcLearningSession entity);
}
