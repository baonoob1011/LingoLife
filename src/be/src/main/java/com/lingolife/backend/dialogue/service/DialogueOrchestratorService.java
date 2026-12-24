package com.lingolife.backend.dialogue.service;

import com.lingolife.backend.dialogue.dto.request.AskCoachRequest;
import com.lingolife.backend.dialogue.dto.request.EndDialogueRequest;
import com.lingolife.backend.dialogue.dto.request.SendDialogueMessageRequest;
import com.lingolife.backend.dialogue.dto.request.StartDialogueRequest;
import com.lingolife.backend.dialogue.dto.response.CoachAnswerResponse;
import com.lingolife.backend.dialogue.dto.response.DialogueExitSummaryResponse;
import com.lingolife.backend.dialogue.dto.response.DialogueTurnResponse;
import com.lingolife.backend.dialogue.dto.response.StartDialogueResponse;

/** Public orchestrator interface coordinating NPC, Conversation, and Learning services. */
public interface DialogueOrchestratorService {
  StartDialogueResponse startDialogue(StartDialogueRequest request);

  DialogueTurnResponse sendMessage(Long conversationId, SendDialogueMessageRequest request);

  CoachAnswerResponse askCoach(Long conversationId, AskCoachRequest request);

  DialogueExitSummaryResponse endDialogue(Long conversationId, EndDialogueRequest request);
}
