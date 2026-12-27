package com.lingolife.backend.profile.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.profile.dto.request.UpdatePlayerProfileRequest;
import com.lingolife.backend.profile.dto.response.PlayerProfileResponse;
import com.lingolife.backend.profile.service.PlayerProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/player/profile")
@RequiredArgsConstructor
@Tag(name = "Player Profile", description = "Own player character profile and avatar selection")
public class PlayerProfileController extends BaseController {

  private final PlayerProfileService playerProfileService;

  @GetMapping
  @PreAuthorize("hasAuthority('" + PermissionCodes.PROFILE_READ + "')")
  @Operation(summary = "Get current player's profile")
  public ResponseEntity<ApiResponse<PlayerProfileResponse>> getOwnProfile() {
    return ok(playerProfileService.getOwnProfile());
  }

  @PatchMapping
  @PreAuthorize("hasAuthority('" + PermissionCodes.PROFILE_UPDATE + "')")
  @Operation(summary = "Update current player's character name or avatar")
  public ResponseEntity<ApiResponse<PlayerProfileResponse>> updateOwnProfile(
      @Valid @RequestBody UpdatePlayerProfileRequest request) {
    return ok(playerProfileService.updateOwnProfile(request));
  }
}
