package com.lingolife.backend.dialogue.dto.request;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.enums.DialogueMode;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

@Schema(description = "Request payload to open a new NPC conversation session")
public record StartDialogueRequest(
    @NotNull Long playerId,
    @Positive Long npcId,
    @Size(max = 100) String npcCode,
    EnglishLevel englishLevel,
    DialogueMode mode,
    @Size(max = 100) String scenarioCode) {}
