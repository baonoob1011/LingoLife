package com.lingolife.backend.multiplayer.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.multiplayer.dto.response.WorldEnterResponse;
import com.lingolife.backend.multiplayer.service.WorldEntryService;
import com.lingolife.backend.permission.constant.PermissionCodes;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/world")
@RequiredArgsConstructor
@Tag(name = "World Entry", description = "Enter the 3D multiplayer city and obtain a WS ticket")
public class WorldEntryController extends BaseController {

  private final WorldEntryService worldEntryService;

  @PostMapping("/enter")
  @PreAuthorize("hasAuthority('" + PermissionCodes.WORLD_ENTER + "')")
  @Operation(summary = "Validate player checkpoint and issue a single-use WebSocket ticket")
  public ResponseEntity<ApiResponse<WorldEnterResponse>> enterWorld() {
    return ok(worldEntryService.enterWorld());
  }
}
