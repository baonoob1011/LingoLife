package com.lingolife.backend.learning.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.common.openapi.ApiResult;
import com.lingolife.backend.learning.dto.response.LearningSessionResponse;
import com.lingolife.backend.learning.dto.response.LearningSessionSummaryResponse;
import com.lingolife.backend.learning.dto.response.ScenarioResponse;
import com.lingolife.backend.learning.service.LearningService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Positive;
import java.util.List;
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
public class LearningController extends BaseController {
  private final LearningService learningService;

  @GetMapping("/buildings/{buildingId}/scenarios")
  @Operation(summary = "List active CEFR learning scenarios for a shop building")
  @ApiResult(badRequest = "Invalid buildingId")
  public ResponseEntity<ApiResponse<List<ScenarioResponse>>> listScenariosByBuilding(
      @Parameter(description = "Positive shop building identifier", example = "1")
          @PathVariable
          @Positive
          Long buildingId) {
    return ok(learningService.listScenariosByBuilding(buildingId));
  }

  @GetMapping("/sessions/{sessionId}/summary")
  @Operation(summary = "Fetch a player's learning session summary and grammar feedback")
  @ApiResult(badRequest = "MISSING_PARAMETER", notFound = "LEARNING_SESSION_NOT_FOUND")
  public ResponseEntity<ApiResponse<LearningSessionSummaryResponse>> getSessionSummary(
      @Parameter(description = "Learning session Long") @PathVariable Long sessionId,
      @Parameter(description = "Owning player Long") @RequestParam Long playerId) {
    return ok(learningService.getSessionSummary(sessionId, playerId));
  }

  @GetMapping("/players/{playerId}/history")
  @Operation(summary = "List recent learning sessions for a player")
  @ApiResult
  public ResponseEntity<ApiResponse<List<LearningSessionResponse>>> listPlayerHistory(
      @Parameter(description = "Player Long") @PathVariable Long playerId) {
    return ok(learningService.listPlayerHistory(playerId));
  }
}
