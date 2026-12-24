package com.lingolife.backend.dialogue.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

@Schema(description = "Request payload to close an active dialogue session")
public record EndDialogueRequest(
    @NotNull Long playerId, @Min(0) @Max(100) Integer score, boolean abandoned) {}
