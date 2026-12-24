package com.lingolife.backend.npc.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.common.openapi.ApiResult;
import com.lingolife.backend.npc.dto.response.NpcEmployeeResponse;
import com.lingolife.backend.npc.service.NpcDirectoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/npcs")
@RequiredArgsConstructor
@Tag(name = "NPC Directory", description = "Read-only NPC roster and persona endpoints per shop")
public class NpcController extends BaseController {
  private static final int CODE_MAX_LENGTH = 100;

  private final NpcDirectoryService npcDirectoryService;

  @GetMapping("/buildings/{buildingId}")
  @Operation(summary = "List active NPCs assigned to a building")
  @ApiResult(badRequest = "Invalid buildingId")
  public ResponseEntity<ApiResponse<List<NpcEmployeeResponse>>> listByBuilding(
      @Parameter(description = "Positive shop building identifier", example = "1")
          @PathVariable
          @Positive
          Long buildingId) {
    return ok(npcDirectoryService.listByBuilding(buildingId));
  }

  @GetMapping("/{npcId}")
  @Operation(summary = "Fetch a single active NPC profile by ID")
  @ApiResult(notFound = "NPC_NOT_FOUND")
  public ResponseEntity<ApiResponse<NpcEmployeeResponse>> getById(
      @Parameter(description = "Positive NPC identifier", example = "1") @PathVariable @Positive
          Long npcId) {
    return ok(npcDirectoryService.getById(npcId));
  }

  @GetMapping("/code/{npcCode}")
  @Operation(summary = "Fetch a single active NPC profile by unique code")
  @ApiResult(notFound = "NPC_NOT_FOUND")
  public ResponseEntity<ApiResponse<NpcEmployeeResponse>> getByCode(
      @Parameter(description = "Unique NPC code", example = "CAFE_LEO_BARISTA")
          @PathVariable
          @NotBlank
          @Size(max = CODE_MAX_LENGTH)
          String npcCode) {
    return ok(npcDirectoryService.getByCode(npcCode));
  }
}
