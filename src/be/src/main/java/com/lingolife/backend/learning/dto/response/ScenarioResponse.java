package com.lingolife.backend.learning.dto.response;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.learning.enums.LearningDifficulty;
import java.util.List;

public record ScenarioResponse(
    Long id,
    Long roleId,
    Long buildingId,
    String scenarioCode,
    String title,
    String description,
    EnglishLevel englishLevel,
    LearningDifficulty difficulty,
    List<ObjectiveResponse> objectives) {}
