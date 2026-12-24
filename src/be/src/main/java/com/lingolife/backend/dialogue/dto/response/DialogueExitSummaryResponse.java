package com.lingolife.backend.dialogue.dto.response;

import com.lingolife.backend.learning.dto.response.LearningFeedbackResponse;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "Post-visit learning recap built from persisted turns and feedback")
public record DialogueExitSummaryResponse(
    Long conversationId,
    Long learningSessionId,
    String npcName,
    String summary,
    int totalTurns,
    List<String> playerSentences,
    List<LearningFeedbackResponse> feedbackItems) {}
