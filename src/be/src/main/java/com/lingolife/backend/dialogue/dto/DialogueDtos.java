package com.lingolife.backend.dialogue.dto;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.conversation.dto.ConversationDtos.ActionInvocationDto;
import com.lingolife.backend.conversation.dto.ConversationDtos.GrammarCorrectionDto;
import com.lingolife.backend.conversation.enums.DialogueMode;
import com.lingolife.backend.learning.dto.LearningDtos.LearningFeedbackDto;
import com.lingolife.backend.learning.dto.LearningDtos.ObjectiveDto;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** Validated request and response contracts for the cross-shop NPC Dialogue Orchestrator API. */
public final class DialogueDtos {
  private static final int CODE_MAX_LENGTH = 100;
  private static final int MESSAGE_MAX_LENGTH = 500;
  private static final int COACH_QUESTION_MAX_LENGTH = 400;

  private DialogueDtos() {}

  @Schema(description = "Request payload to open a new NPC conversation session")
  public record StartDialogueRequest(
      @NotNull UUID playerId,
      @Positive Long npcId,
      @Size(max = CODE_MAX_LENGTH) String npcCode,
      EnglishLevel englishLevel,
      DialogueMode mode,
      @Size(max = CODE_MAX_LENGTH) String scenarioCode) {}

  @Schema(description = "Initialized NPC conversation session and opening greeting")
  public record StartDialogueResponse(
      UUID conversationId,
      UUID learningSessionId,
      Long npcId,
      String npcCode,
      String npcName,
      String roleName,
      String voiceKey,
      EnglishLevel englishLevel,
      DialogueMode mode,
      String scenarioCode,
      String scenarioTitle,
      List<ObjectiveDto> objectives,
      String openingReplyEn,
      String openingReplyVi,
      List<String> suggestedResponses) {}

  @Schema(description = "Learner turn payload for SCENARIO or FREE_TALK dialogue")
  public record SendDialogueMessageRequest(
      @NotNull UUID playerId,
      @NotBlank @Size(max = MESSAGE_MAX_LENGTH) String message,
      DialogueMode mode,
      EnglishLevel englishLevel,
      @Size(max = CODE_MAX_LENGTH) String scenarioCode) {}

  @Schema(description = "Grounded NPC reply, non-intrusive grammar feedback, and verified action")
  public record DialogueTurnResponse(
      UUID conversationId,
      Long playerMessageId,
      Long npcMessageId,
      DialogueMode mode,
      String replyEn,
      String replyVi,
      List<String> suggestedResponses,
      GrammarCorrectionDto grammarFeedback,
      ActionInvocationDto action,
      List<String> completedObjectiveCodes,
      List<String> matchedVocabulary,
      String provider) {}

  @Schema(description = "Out-of-character question for the bilingual English coach")
  public record AskCoachRequest(
      @NotNull UUID playerId,
      @NotBlank @Size(max = COACH_QUESTION_MAX_LENGTH) String question,
      EnglishLevel englishLevel) {}

  @Schema(description = "Bilingual coach explanation with natural example and vocabulary hint")
  public record CoachAnswerResponse(
      UUID conversationId,
      String answerVi,
      String naturalExampleEn,
      String pronunciationTip,
      String suggestedVocabWord,
      String suggestedVocabMeaningVi,
      String provider) {}

  @Schema(description = "Request payload to close an active dialogue session")
  public record EndDialogueRequest(
      @NotNull UUID playerId, @Min(0) @Max(100) Integer score, boolean abandoned) {}

  @Schema(description = "Post-visit learning recap built from persisted turns and feedback")
  public record DialogueExitSummaryResponse(
      UUID conversationId,
      UUID learningSessionId,
      String npcName,
      String summary,
      int totalTurns,
      List<String> playerSentences,
      List<LearningFeedbackDto> feedbackItems) {}
}
