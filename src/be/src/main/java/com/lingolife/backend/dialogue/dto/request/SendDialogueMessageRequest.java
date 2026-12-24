package com.lingolife.backend.dialogue.dto.request;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.enums.DialogueMode;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(description = "Learner turn payload for SCENARIO or FREE_TALK dialogue")
public record SendDialogueMessageRequest(
    @NotNull Long playerId,
    @NotBlank @Size(max = 500) String message,
    DialogueMode mode,
    EnglishLevel englishLevel,
    @Size(max = 100) String scenarioCode) {}
