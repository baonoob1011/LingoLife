package com.lingolife.backend.avatar.controller;

import com.lingolife.backend.avatar.dto.response.AvatarResponse;
import com.lingolife.backend.avatar.service.AvatarService;
import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/avatars")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('" + PermissionCodes.PROFILE_READ + "')")
@Tag(name = "Avatars", description = "Available 3D player avatars")
public class AvatarController extends BaseController {

  private final AvatarService avatarService;

  @GetMapping
  @Operation(summary = "List active player avatars")
  public ResponseEntity<ApiResponse<List<AvatarResponse>>> listActiveAvatars() {
    return ok(avatarService.getActiveAvatars());
  }
}
