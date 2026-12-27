package com.lingolife.backend.admin.controller;

import com.lingolife.backend.admin.dto.request.UpdateUserRolesRequest;
import com.lingolife.backend.admin.dto.request.UpdateUserStatusRequest;
import com.lingolife.backend.admin.dto.response.AdminDashboardResponse;
import com.lingolife.backend.admin.dto.response.AdminUserResponse;
import com.lingolife.backend.admin.service.AdminManagementService;
import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@Tag(name = "Administration", description = "Admin dashboard summary and user/role management")
public class AdminController extends BaseController {

  private final AdminManagementService adminManagementService;

  @GetMapping("/dashboard")
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_DASHBOARD_READ + "')")
  @Operation(summary = "Get platform overview counters for the admin dashboard")
  public ResponseEntity<ApiResponse<AdminDashboardResponse>> getDashboardSummary() {
    return ok(adminManagementService.getDashboardSummary());
  }

  @GetMapping("/users")
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_USER_READ + "')")
  @Operation(summary = "List all registered user accounts and their roles")
  public ResponseEntity<ApiResponse<List<AdminUserResponse>>> listUsers() {
    return ok(adminManagementService.listUsers());
  }

  @PatchMapping("/users/{userId}/status")
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_USER_MANAGE + "')")
  @Operation(summary = "Update a user's account status")
  public ResponseEntity<ApiResponse<AdminUserResponse>> updateUserStatus(
      @PathVariable Long userId, @Valid @RequestBody UpdateUserStatusRequest request) {
    return ok(adminManagementService.updateUserStatus(userId, request));
  }

  @PutMapping("/users/{userId}/roles")
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_USER_MANAGE + "')")
  @Operation(summary = "Replace a user's assigned roles")
  public ResponseEntity<ApiResponse<AdminUserResponse>> updateUserRoles(
      @PathVariable Long userId, @Valid @RequestBody UpdateUserRolesRequest request) {
    return ok(adminManagementService.updateUserRoles(userId, request));
  }
}
