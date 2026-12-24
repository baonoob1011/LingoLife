package com.lingolife.backend.dialogue.controller;

import com.lingolife.backend.common.response.ApiResponse;
import com.lingolife.backend.dialogue.dto.DialogueDtos.AskCoachRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.CoachAnswerResponse;
import com.lingolife.backend.dialogue.dto.DialogueDtos.DialogueExitSummaryResponse;
import com.lingolife.backend.dialogue.dto.DialogueDtos.DialogueTurnResponse;
import com.lingolife.backend.dialogue.dto.DialogueDtos.EndDialogueRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.SendDialogueMessageRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.StartDialogueRequest;
import com.lingolife.backend.dialogue.dto.DialogueDtos.StartDialogueResponse;
import com.lingolife.backend.dialogue.service.DialogueOrchestratorService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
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
public class DialogueController {
  private final DialogueOrchestratorService dialogueService;

  @PostMapping("/sessions")
  @Operation(summary = "Start a new NPC conversation session (scenario or free talk)")
  @ApiResponses({
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "201",
        description = "CREATED"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "400",
        description = "VALIDATION_ERROR / NPC_IDENTIFIER_REQUIRED / INVALID_DIALOGUE_MODE"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "NPC_NOT_FOUND / SCENARIO_NOT_FOUND")
  })
  public ResponseEntity<ApiResponse<StartDialogueResponse>> startSession(
      @Valid @RequestBody StartDialogueRequest request) {
    return ApiResponse.created(dialogueService.startDialogue(request)).toResponseEntity();
  }

  @PostMapping("/sessions/{conversationId}/messages")
  @Operation(summary = "Send a player message and receive grounded NPC reply, feedback and action")
  @ApiResponses({
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "OK"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "400",
        description = "VALIDATION_ERROR / INVALID_DIALOGUE_MODE"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "CONVERSATION_NOT_FOUND"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "409",
        description = "CONVERSATION_ALREADY_CLOSED"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "429",
        description = "AI_RATE_LIMIT_EXCEEDED")
  })
  public ResponseEntity<ApiResponse<DialogueTurnResponse>> sendMessage(
      @Parameter(description = "Active conversation UUID") @PathVariable UUID conversationId,
      @Valid @RequestBody SendDialogueMessageRequest request) {
    return ApiResponse.ok(dialogueService.sendMessage(conversationId, request)).toResponseEntity();
  }

  @PostMapping("/sessions/{conversationId}/coach")
  @Operation(summary = "Ask the bilingual English coach outside NPC roleplay")
  @ApiResponses({
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "OK"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "400",
        description = "VALIDATION_ERROR"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "CONVERSATION_NOT_FOUND"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "429",
        description = "AI_RATE_LIMIT_EXCEEDED")
  })
  public ResponseEntity<ApiResponse<CoachAnswerResponse>> askCoach(
      @Parameter(description = "Conversation UUID for context") @PathVariable UUID conversationId,
      @Valid @RequestBody AskCoachRequest request) {
    return ApiResponse.ok(dialogueService.askCoach(conversationId, request)).toResponseEntity();
  }

  @PostMapping("/sessions/{conversationId}/end")
  @Operation(summary = "Close conversation session and return exit learning summary")
  @ApiResponses({
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "OK"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "400",
        description = "VALIDATION_ERROR"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "CONVERSATION_NOT_FOUND")
  })
  public ResponseEntity<ApiResponse<DialogueExitSummaryResponse>> endSession(
      @Parameter(description = "Conversation UUID to close") @PathVariable UUID conversationId,
      @Valid @RequestBody EndDialogueRequest request) {
    return ApiResponse.ok(dialogueService.endDialogue(conversationId, request)).toResponseEntity();
  }
}
