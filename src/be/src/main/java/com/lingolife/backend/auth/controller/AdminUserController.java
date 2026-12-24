package com.lingolife.backend.auth.controller;

import com.lingolife.backend.auth.dto.AccountPrincipal;
import com.lingolife.backend.auth.dto.request.UserListQuery;
import com.lingolife.backend.auth.dto.request.UserStatusRequest;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import com.lingolife.backend.auth.dto.response.UserPageResponse;
import com.lingolife.backend.auth.service.AdminUserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/users")
@Tag(
    name = "Admin accounts",
    description = "Active approved ADMIN accounts have equal management privileges")
public class AdminUserController {
  private final AdminUserService service;

  public AdminUserController(AdminUserService service) {
    this.service = service;
  }

  @GetMapping
  @Operation(
      summary = "List accounts",
      description =
          "Excludes the authenticated administrator from results and totals. Zero-based pagination, size 1-100. Search matches email/username without case sensitivity. Sort defaults to createdAt descending.")
  @SecurityRequirement(name = "bearerAuth")
  ResponseEntity<UserPageResponse> list(
      @Parameter(hidden = true) @AuthenticationPrincipal AccountPrincipal principal,
      @Valid @ParameterObject @ModelAttribute UserListQuery query) {
    return noStore(service.list(principal.userId(), query));
  }

  @GetMapping("/pending")
  @Operation(
      summary = "List accounts awaiting approval",
      description =
          "Same pagination and filters as the account list; approvalStatus is fixed to PENDING.")
  @SecurityRequirement(name = "bearerAuth")
  ResponseEntity<UserPageResponse> pending(
      @Parameter(hidden = true) @AuthenticationPrincipal AccountPrincipal principal,
      @Valid @ParameterObject @ModelAttribute UserListQuery query) {
    return noStore(service.pending(principal.userId(), query));
  }

  @GetMapping("/{id}")
  @Operation(summary = "Get an account by ID")
  @SecurityRequirement(name = "bearerAuth")
  ResponseEntity<AccountResponse> detail(
      @Parameter(hidden = true) @AuthenticationPrincipal AccountPrincipal principal,
      @PathVariable UUID id) {
    return noStore(service.detail(principal.userId(), id));
  }

  @PostMapping("/{id}/approve")
  @Operation(summary = "Approve a pending ADMIN or MODERATOR account")
  ResponseEntity<AccountResponse> approve(
      @Parameter(hidden = true) @AuthenticationPrincipal AccountPrincipal principal,
      @PathVariable UUID id) {
    return noStore(service.approve(principal.userId(), id));
  }

  @PostMapping("/{id}/reject")
  @Operation(summary = "Reject a pending ADMIN or MODERATOR account")
  ResponseEntity<AccountResponse> reject(
      @Parameter(hidden = true) @AuthenticationPrincipal AccountPrincipal principal,
      @PathVariable UUID id) {
    return noStore(service.reject(principal.userId(), id));
  }

  @PatchMapping("/{id}/status")
  @Operation(
      summary = "Change account status",
      description =
          "Disabling an account revokes its sessions. Cannot disable yourself or the last active approved admin.")
  ResponseEntity<AccountResponse> status(
      @Parameter(hidden = true) @AuthenticationPrincipal AccountPrincipal principal,
      @PathVariable UUID id,
      @Valid @RequestBody UserStatusRequest request) {
    return noStore(service.changeStatus(principal.userId(), id, request.status()));
  }

  private <T> ResponseEntity<T> noStore(T body) {
    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
  }
}
