package com.lingolife.backend.learning.controller;

import com.lingolife.backend.common.response.ApiResponse;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionDto;
import com.lingolife.backend.learning.dto.LearningDtos.LearningSessionSummaryDto;
import com.lingolife.backend.learning.dto.LearningDtos.ScenarioDto;
import com.lingolife.backend.learning.service.LearningService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/learning")
@RequiredArgsConstructor
@Tag(name = "Learning Scenarios & Progress", description = "CEFR scenarios, summaries and history")
public class LearningController {
  private final LearningService learningService;

  @GetMapping("/buildings/{buildingId}/scenarios")
  @Operation(summary = "List active CEFR learning scenarios for a shop building")
  @ApiResponses({
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "OK"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "400",
        description = "Invalid buildingId")
  })
  public ResponseEntity<ApiResponse<List<ScenarioDto>>> listScenariosByBuilding(
      @Parameter(description = "Positive shop building identifier", example = "1")
          @PathVariable
          @Positive
          Long buildingId) {
    return ApiResponse.ok(learningService.listScenariosByBuilding(buildingId)).toResponseEntity();
  }

  @GetMapping("/sessions/{sessionId}/summary")
  @Operation(summary = "Fetch a player's learning session summary and grammar feedback")
  @ApiResponses({
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "OK"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "400",
        description = "MISSING_PARAMETER"),
    @io.swagger.v3.oas.annotations.responses.ApiResponse(
        responseCode = "404",
        description = "LEARNING_SESSION_NOT_FOUND")
  })
  public ResponseEntity<ApiResponse<LearningSessionSummaryDto>> getSessionSummary(
      @Parameter(description = "Learning session UUID") @PathVariable UUID sessionId,
      @Parameter(description = "Owning player UUID") @RequestParam UUID playerId) {
    return ApiResponse.ok(learningService.getSessionSummary(sessionId, playerId))
        .toResponseEntity();
  }

  @GetMapping("/players/{playerId}/history")
  @Operation(summary = "List recent learning sessions for a player")
  @ApiResponses({
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "OK")
  })
  public ResponseEntity<ApiResponse<List<LearningSessionDto>>> listPlayerHistory(
      @Parameter(description = "Player UUID") @PathVariable UUID playerId) {
    return ApiResponse.ok(learningService.listPlayerHistory(playerId)).toResponseEntity();
  }
}
