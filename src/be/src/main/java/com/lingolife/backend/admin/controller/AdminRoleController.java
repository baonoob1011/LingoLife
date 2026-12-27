package com.lingolife.backend.admin.controller;

import com.lingolife.backend.admin.dto.request.CreateRoleRequest;
import com.lingolife.backend.admin.dto.request.UpdateRoleRequest;
import com.lingolife.backend.admin.dto.response.AdminPermissionResponse;
import com.lingolife.backend.admin.dto.response.AdminRoleResponse;
import com.lingolife.backend.admin.service.AdminRoleService;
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
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@Tag(name = "Administration", description = "Admin role CRUD synchronized with AWS Cognito Groups")
public class AdminRoleController extends BaseController {

  private final AdminRoleService adminRoleService;

  @GetMapping("/roles")
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_ROLE_READ + "')")
  @Operation(summary = "List all roles synchronized with Cognito Groups")
  public ResponseEntity<ApiResponse<List<AdminRoleResponse>>> listRoles() {
    return ok(adminRoleService.listRoles());
  }

  @GetMapping("/permissions")
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_ROLE_READ + "')")
  @Operation(summary = "List all active permissions assignable to roles")
  public ResponseEntity<ApiResponse<List<AdminPermissionResponse>>> listPermissions() {
    return ok(adminRoleService.listPermissions());
  }

  @PostMapping("/roles")
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_ROLE_MANAGE + "')")
  @Operation(summary = "Create a role in both PostgreSQL and AWS Cognito Groups")
  public ResponseEntity<ApiResponse<AdminRoleResponse>> createRole(
      @Valid @RequestBody CreateRoleRequest request) {
    return created(adminRoleService.createRole(request));
  }

  @PutMapping("/roles/{roleId}")
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_ROLE_MANAGE + "')")
  @Operation(summary = "Update a role in both PostgreSQL and AWS Cognito Groups")
  public ResponseEntity<ApiResponse<AdminRoleResponse>> updateRole(
      @PathVariable Long roleId, @Valid @RequestBody UpdateRoleRequest request) {
    return ok(adminRoleService.updateRole(roleId, request));
  }

  @DeleteMapping("/roles/{roleId}")
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_ROLE_MANAGE + "')")
  @Operation(summary = "Delete a custom role from both PostgreSQL and AWS Cognito Groups")
  public ResponseEntity<ApiResponse<Void>> deleteRole(@PathVariable Long roleId) {
    adminRoleService.deleteRole(roleId);
    return message("Role deleted");
  }
}
