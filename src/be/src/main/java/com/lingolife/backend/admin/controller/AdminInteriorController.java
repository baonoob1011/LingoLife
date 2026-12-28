package com.lingolife.backend.admin.controller;

import com.lingolife.backend.admin.dto.request.InteriorObjectRequest;
import com.lingolife.backend.admin.service.AdminInteriorService;
import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.interior.dto.response.InteriorInstanceResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/scenes/{sceneId}/interior/objects")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_CONTENT_MANAGE + "')")
public class AdminInteriorController extends BaseController {
  private final AdminInteriorService service;

  @PostMapping
  public ResponseEntity<ApiResponse<InteriorInstanceResponse>> create(
      @PathVariable Long sceneId, @Valid @RequestBody InteriorObjectRequest request) {
    return created(service.create(sceneId, request));
  }

  @PutMapping("/{objectId}")
  public ResponseEntity<ApiResponse<InteriorInstanceResponse>> update(
      @PathVariable Long sceneId,
      @PathVariable Long objectId,
      @Valid @RequestBody InteriorObjectRequest request) {
    return ok(service.update(sceneId, objectId, request));
  }

  @DeleteMapping("/{objectId}")
  public ResponseEntity<ApiResponse<Void>> deactivate(
      @PathVariable Long sceneId, @PathVariable Long objectId, @RequestParam Long version) {
    service.deactivate(sceneId, objectId, version);
    return message("Object deactivated");
  }
}
