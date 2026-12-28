package com.lingolife.backend.admin.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.store.dto.request.RestockRequest;
import com.lingolife.backend.store.dto.response.RestockResponse;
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
@RequestMapping("/admin/store-inventory/{inventoryId}")
@PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_STORE_MANAGE + "')")
@RequiredArgsConstructor
public class AdminStoreInventoryController extends BaseController {
  private final StoreBusinessService service;

  @PostMapping("/restock")
  public ResponseEntity<ApiResponse<RestockResponse>> restock(
      @PathVariable Long inventoryId, @Valid @RequestBody RestockRequest request) {
    return ok(service.restock(inventoryId, request));
  }
}
