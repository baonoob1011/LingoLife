package com.lingolife.backend.dialogue.service;

import com.lingolife.backend.dialogue.dto.DialogueDtos.AskCoachRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.CoachAnswerResponse;
import com.lingolife.backend.dialogue.dto.DialogueDtos.DialogueExitSummaryResponse;
import com.lingolife.backend.dialogue.dto.DialogueDtos.DialogueTurnResponse;
import com.lingolife.backend.dialogue.dto.DialogueDtos.EndDialogueRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.SendDialogueMessageRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.StartDialogueRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.StartDialogueResponse;
import java.util.UUID;

/** Public orchestrator interface coordinating NPC, Conversation, and Learning services. */
public interface DialogueOrchestratorService {
  StartDialogueResponse startDialogue(StartDialogueRequest request);

  DialogueTurnResponse sendMessage(UUID conversationId, SendDialogueMessageRequest request);

  CoachAnswerResponse askCoach(UUID conversationId, AskCoachRequest request);

  DialogueExitSummaryResponse endDialogue(UUID conversationId, EndDialogueRequest request);
}
