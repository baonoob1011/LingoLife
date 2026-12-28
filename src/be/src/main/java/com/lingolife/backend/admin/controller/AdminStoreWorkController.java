package com.lingolife.backend.admin.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.store.dto.request.AssignWorkRequest;
import com.lingolife.backend.store.dto.response.WorkResponse;
import com.lingolife.backend.store.enums.NpcWorkStatus;
import com.lingolife.backend.store.service.StoreBusinessService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/store-orders/{orderId}/work")
@PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_STORE_MANAGE + "')")
@RequiredArgsConstructor
public class AdminStoreWorkController extends BaseController {
  private final StoreBusinessService service;

  @PostMapping
  public ResponseEntity<ApiResponse<WorkResponse>> assign(
      @PathVariable Long orderId, @Valid @RequestBody AssignWorkRequest request) {
    return ok(service.assignWork(orderId, request));
  }

  @PostMapping("/start")
  public ResponseEntity<ApiResponse<WorkResponse>> start(@PathVariable Long orderId) {
    return ok(service.updateWork(orderId, NpcWorkStatus.IN_PROGRESS));
  }

  @PostMapping("/complete")
  public ResponseEntity<ApiResponse<WorkResponse>> complete(@PathVariable Long orderId) {
    return ok(service.updateWork(orderId, NpcWorkStatus.COMPLETED));
  }
}
