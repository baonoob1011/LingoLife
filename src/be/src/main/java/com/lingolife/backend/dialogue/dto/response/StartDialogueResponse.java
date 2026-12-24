package com.lingolife.backend.dialogue.dto.response;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.enums.DialogueMode;
import com.lingolife.backend.learning.dto.response.ObjectiveResponse;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "Initialized NPC conversation session and opening greeting")
public record StartDialogueResponse(
    Long conversationId,
    Long learningSessionId,
    Long npcId,
    String npcCode,
    String npcName,
    String roleName,
    String voiceKey,
    EnglishLevel englishLevel,
    DialogueMode mode,
    String scenarioCode,
    String scenarioTitle,
    List<ObjectiveResponse> objectives,
    String openingReplyEn,
    String openingReplyVi,
    List<String> suggestedResponses) {}
