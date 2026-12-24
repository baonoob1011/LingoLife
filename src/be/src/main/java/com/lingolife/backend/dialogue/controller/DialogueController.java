package com.lingolife.backend.dialogue.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.common.openapi.ApiResult;
import com.lingolife.backend.dialogue.dto.request.AskCoachRequest;
import com.lingolife.backend.dialogue.dto.request.EndDialogueRequest;
import com.lingolife.backend.dialogue.dto.request.SendDialogueMessageRequest;
import com.lingolife.backend.dialogue.dto.request.StartDialogueRequest;
import com.lingolife.backend.dialogue.dto.response.CoachAnswerResponse;
import com.lingolife.backend.dialogue.dto.response.DialogueExitSummaryResponse;
import com.lingolife.backend.dialogue.dto.response.DialogueTurnResponse;
import com.lingolife.backend.dialogue.dto.response.StartDialogueResponse;
import com.lingolife.backend.dialogue.service.DialogueOrchestratorService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dialogue")
@RequiredArgsConstructor
@Tag(
    name = "NPC Dialogue Engine",
    description = "Reusable cross-shop AI conversation engine (SCENARIO, FREE_TALK, COACH)")
public class DialogueController extends BaseController {
  private final DialogueOrchestratorService dialogueService;

  @PostMapping("/sessions")
  @Operation(summary = "Start a new NPC conversation session (scenario or free talk)")
  @ApiResult(
      success = "201",
      badRequest = "VALIDATION_ERROR / NPC_IDENTIFIER_REQUIRED / INVALID_DIALOGUE_MODE",
      notFound = "NPC_NOT_FOUND / SCENARIO_NOT_FOUND")
  public ResponseEntity<ApiResponse<StartDialogueResponse>> startSession(
      @Valid @RequestBody StartDialogueRequest request) {
    return created(dialogueService.startDialogue(request));
  }

  @PostMapping("/sessions/{conversationId}/messages")
  @Operation(summary = "Send a player message and receive grounded NPC reply, feedback and action")
  @ApiResult(
      badRequest = "VALIDATION_ERROR / INVALID_DIALOGUE_MODE",
      notFound = "CONVERSATION_NOT_FOUND",
      conflict = "CONVERSATION_ALREADY_CLOSED",
      tooManyRequests = "AI_RATE_LIMIT_EXCEEDED")
  public ResponseEntity<ApiResponse<DialogueTurnResponse>> sendMessage(
      @Parameter(description = "Active conversation Long") @PathVariable Long conversationId,
      @Valid @RequestBody SendDialogueMessageRequest request) {
    return ok(dialogueService.sendMessage(conversationId, request));
  }

  @PostMapping("/sessions/{conversationId}/coach")
  @Operation(summary = "Ask the bilingual English coach outside NPC roleplay")
  @ApiResult(
      badRequest = "VALIDATION_ERROR",
      notFound = "CONVERSATION_NOT_FOUND",
      tooManyRequests = "AI_RATE_LIMIT_EXCEEDED")
  public ResponseEntity<ApiResponse<CoachAnswerResponse>> askCoach(
      @Parameter(description = "Conversation Long for context") @PathVariable Long conversationId,
      @Valid @RequestBody AskCoachRequest request) {
    return ok(dialogueService.askCoach(conversationId, request));
  }

  @PostMapping("/sessions/{conversationId}/end")
  @Operation(summary = "Close conversation session and return exit learning summary")
  @ApiResult(badRequest = "VALIDATION_ERROR", notFound = "CONVERSATION_NOT_FOUND")
  public ResponseEntity<ApiResponse<DialogueExitSummaryResponse>> endSession(
      @Parameter(description = "Conversation Long to close") @PathVariable Long conversationId,
      @Valid @RequestBody EndDialogueRequest request) {
    return ok(dialogueService.endDialogue(conversationId, request));
  }
}
