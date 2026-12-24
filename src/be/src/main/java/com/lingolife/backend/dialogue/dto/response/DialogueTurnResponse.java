package com.lingolife.backend.dialogue.dto.response;

import com.lingolife.backend.conversation.dto.response.ActionInvocationResponse;
import com.lingolife.backend.conversation.dto.response.GrammarCorrectionResponse;
import com.lingolife.backend.conversation.enums.DialogueMode;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

@Schema(description = "Grounded NPC reply, non-intrusive grammar feedback, and verified action")
public record DialogueTurnResponse(
    Long conversationId,
    Long playerMessageId,
    Long npcMessageId,
    DialogueMode mode,
    String replyEn,
    String replyVi,
    List<String> suggestedResponses,
    GrammarCorrectionResponse grammarFeedback,
    ActionInvocationResponse action,
    List<String> completedObjectiveCodes,
    List<String> matchedVocabulary,
    String provider) {}
