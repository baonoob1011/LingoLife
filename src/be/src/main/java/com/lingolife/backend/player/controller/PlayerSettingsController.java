package com.lingolife.backend.player.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.player.dto.request.UpdatePlayerSettingsRequest;
import com.lingolife.backend.player.dto.response.PlayerSettingsResponse;
import com.lingolife.backend.player.service.PlayerSettingsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/player/settings")
@RequiredArgsConstructor
@Tag(name = "Player Settings", description = "Own player audio, control, and language settings")
public class PlayerSettingsController extends BaseController {

  private final PlayerSettingsService playerSettingsService;

  @GetMapping
  @PreAuthorize("hasAuthority('" + PermissionCodes.PROFILE_READ + "')")
  @Operation(summary = "Get current player's settings")
  public ResponseEntity<ApiResponse<PlayerSettingsResponse>> getOwnSettings() {
    return ok(playerSettingsService.getOwnSettings());
  }

  @PutMapping
  @PreAuthorize("hasAuthority('" + PermissionCodes.SETTINGS_UPDATE + "')")
  @Operation(summary = "Update current player's settings")
  public ResponseEntity<ApiResponse<PlayerSettingsResponse>> updateOwnSettings(
      @Valid @RequestBody UpdatePlayerSettingsRequest request) {
    return ok(playerSettingsService.updateOwnSettings(request));
  }
}
