package com.lingolife.backend.dialogue.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.DomainException;
import com.lingolife.backend.conversation.enums.DialogueMode;
import com.lingolife.backend.dialogue.dto.DialogueDtos.StartDialogueResponse;
import com.lingolife.backend.dialogue.service.DialogueOrchestratorService;
import com.lingolife.backend.exception.DomainApiExceptionHandler;
import com.lingolife.backend.learning.controller.LearningController;
import com.lingolife.backend.learning.service.LearningService;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class DialogueControllerTest {
  private DialogueOrchestratorService dialogueService;
  private LearningService learningService;
  private MockMvc mockMvc;

  @BeforeEach
  void setUp() {
    dialogueService = mock(DialogueOrchestratorService.class);
    learningService = mock(LearningService.class);
    mockMvc =
        MockMvcBuilders.standaloneSetup(
                new DialogueController(dialogueService), new LearningController(learningService))
            .setControllerAdvice(new DomainApiExceptionHandler())
            .build();
  }

  @Test
  void returns201CreatedWithSynchronizedEnvelopeStatus() throws Exception {
    UUID convId = UUID.randomUUID();
    when(dialogueService.startDialogue(any()))
        .thenReturn(
            new StartDialogueResponse(
                convId,
                null,
                1L,
                "CAFE_LEO_BARISTA",
                "Leo",
                "Barista",
                "en-US-male-warm",
                EnglishLevel.A2,
                DialogueMode.FREE_TALK,
                null,
                null,
                List.of(),
                "Hi!",
                "Chào bạn!",
                List.of("Hello!")));

    mockMvc
        .perform(
            post("/api/dialogue/sessions")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {
                      "playerId": "%s",
                      "npcCode": "CAFE_LEO_BARISTA",
                      "englishLevel": "A2",
                      "mode": "FREE_TALK"
                    }
                    """
                        .formatted(UUID.randomUUID())))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.success").value(true))
        .andExpect(jsonPath("$.status").value(201))
        .andExpect(jsonPath("$.code").value("CREATED"))
        .andExpect(jsonPath("$.data.conversationId").value(convId.toString()))
        .andExpect(jsonPath("$.errors").doesNotExist());
  }

  @Test
  void mapsDomainErrorCodesToExactHttpStatusAndMachineCode() throws Exception {
    UUID convId = UUID.randomUUID();
    UUID playerId = UUID.randomUUID();

    // 404 NPC_NOT_FOUND
    when(dialogueService.startDialogue(any()))
        .thenThrow(new DomainException(ErrorCode.NPC_NOT_FOUND));
    mockMvc
        .perform(
            post("/api/dialogue/sessions")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"playerId\":\"" + playerId + "\",\"npcCode\":\"UNKNOWN\"}"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.success").value(false))
        .andExpect(jsonPath("$.status").value(404))
        .andExpect(jsonPath("$.code").value("NPC_NOT_FOUND"))
        .andExpect(jsonPath("$.message").value(ErrorCode.NPC_NOT_FOUND.getMessage()))
        .andExpect(jsonPath("$.data").doesNotExist());

    // 409 CONVERSATION_ALREADY_CLOSED
    doThrow(new DomainException(ErrorCode.CONVERSATION_ALREADY_CLOSED))
        .when(dialogueService)
        .sendMessage(any(), any());
    mockMvc
        .perform(
            post("/api/dialogue/sessions/{id}/messages", convId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"playerId\":\"" + playerId + "\",\"message\":\"Hi\"}"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.status").value(409))
        .andExpect(jsonPath("$.code").value("CONVERSATION_ALREADY_CLOSED"));

    // 429 AI_RATE_LIMIT_EXCEEDED
    doThrow(new DomainException(ErrorCode.AI_RATE_LIMIT_EXCEEDED))
        .when(dialogueService)
        .sendMessage(any(), any());
    mockMvc
        .perform(
            post("/api/dialogue/sessions/{id}/messages", convId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"playerId\":\"" + playerId + "\",\"message\":\"Hi\"}"))
        .andExpect(status().isTooManyRequests())
        .andExpect(jsonPath("$.status").value(429))
        .andExpect(jsonPath("$.code").value("AI_RATE_LIMIT_EXCEEDED"));
  }

  @Test
  void mapsValidationMissingParamAndUnexpected500Safely() throws Exception {
    UUID convId = UUID.randomUUID();
    UUID playerId = UUID.randomUUID();

    // 400 VALIDATION_ERROR with field details
    mockMvc
        .perform(
            post("/api/dialogue/sessions/{id}/messages", convId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"playerId\":\"" + playerId + "\",\"message\":\"   \"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
        .andExpect(jsonPath("$.errors[0].field").value("message"));

    // 400 MISSING_PARAMETER
    mockMvc
        .perform(get("/api/learning/sessions/{id}/summary", UUID.randomUUID()))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.code").value("MISSING_PARAMETER"))
        .andExpect(jsonPath("$.errors[0].field").value("playerId"));

    // 500 INTERNAL_ERROR without leaking internal exception message
    when(dialogueService.sendMessage(any(), any()))
        .thenThrow(new RuntimeException("sensitive internal SQL error"));
    mockMvc
        .perform(
            post("/api/dialogue/sessions/{id}/messages", convId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"playerId\":\"" + playerId + "\",\"message\":\"Hi\"}"))
        .andExpect(status().isInternalServerError())
        .andExpect(jsonPath("$.status").value(500))
        .andExpect(jsonPath("$.code").value("INTERNAL_ERROR"))
        .andExpect(jsonPath("$.message").value(ErrorCode.INTERNAL_ERROR.getMessage()));
  }
}
