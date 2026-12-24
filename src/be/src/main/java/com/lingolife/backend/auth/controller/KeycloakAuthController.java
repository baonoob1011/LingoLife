package com.lingolife.backend.auth.controller;

import com.lingolife.backend.auth.dto.AccountPrincipal;
import com.lingolife.backend.auth.dto.request.EnrollmentRequest;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import com.lingolife.backend.auth.service.AccountService;
import com.lingolife.backend.auth.service.KeycloakSessionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication")
@ConditionalOnProperty(name = "auth.provider", havingValue = "keycloak")
public class KeycloakAuthController {
  private final AccountService accounts;
  private final KeycloakSessionService sessions;

  public KeycloakAuthController(AccountService accounts, KeycloakSessionService sessions) {
    this.accounts = accounts;
    this.sessions = sessions;
  }

  @GetMapping("/config")
  @Operation(summary = "Get public Keycloak login configuration")
  ResponseEntity<Map<String, String>> config() {
    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(sessions.configuration());
  }

  @PostMapping("/enroll")
  @Operation(
      summary = "Enroll your existing Keycloak identity in LingoLife",
      description =
          "For identities created through Keycloak/SSO. Roles remain local; ADMIN/MODERATOR wait for approval. Existing enrollment is returned without changing its roles.")
  ResponseEntity<AccountResponse> enroll(
      @Parameter(hidden = true) @AuthenticationPrincipal AccountPrincipal principal,
      @Valid @RequestBody EnrollmentRequest request) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(accounts.enroll(principal, request.role()));
  }

  @PostMapping("/logout")
  @Operation(
      summary = "Revoke the current Keycloak session",
      description =
          "Other device sessions remain active. Access tokens from this session fail subsequent introspection.")
  ResponseEntity<Void> logout(
      @Parameter(hidden = true) @AuthenticationPrincipal AccountPrincipal principal) {
    sessions.logout(principal);
    return ResponseEntity.noContent().build();
  }
}
