package com.lingolife.backend.interior.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.interior.dto.response.InteriorLayoutResponse;
import com.lingolife.backend.interior.service.InteriorLayoutService;
import com.lingolife.backend.permission.constant.PermissionCodes;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/scenes")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('" + PermissionCodes.WORLD_ENTER + "')")
public class InteriorController extends BaseController {
  private final InteriorLayoutService interiorLayoutService;

  @GetMapping("/{sceneId}/interior")
  public ResponseEntity<ApiResponse<InteriorLayoutResponse>> getLayout(@PathVariable Long sceneId) {
    return ok(interiorLayoutService.findLayout(sceneId));
  }
}
