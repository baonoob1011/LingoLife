package com.lingolife.backend.dialogue.dto.request;

import com.lingolife.backend.common.enums.EnglishLevel;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Schema(description = "Out-of-character question for the bilingual English coach")
public record AskCoachRequest(
    @NotNull Long playerId,
    @NotBlank @Size(max = 400) String question,
    EnglishLevel englishLevel) {}
