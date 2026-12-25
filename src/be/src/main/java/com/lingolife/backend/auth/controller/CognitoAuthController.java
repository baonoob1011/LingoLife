package com.lingolife.backend.auth.controller;

import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.response.AuthSessionResponse;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import com.lingolife.backend.auth.service.CognitoAuthService;
import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "Cognito login, refresh token, and logout")
public class CognitoAuthController extends BaseController {

  private final CognitoAuthService authService;

  @PostMapping("/login")
  @Operation(summary = "Login with Cognito")
  public ResponseEntity<ApiResponse<TokenResponse>> login(
      @Valid @RequestBody LoginRequest request) {
    AuthSessionResponse result = authService.login(request);
    return ok(result.token(), result.headers());
  }

  @PostMapping("/refresh")
  @Operation(summary = "Refresh access token using HttpOnly refresh cookie")
  public ResponseEntity<ApiResponse<TokenResponse>> refresh(HttpServletRequest request) {
    AuthSessionResponse result = authService.refresh(request);
    return ok(result.token(), result.headers());
  }

  @PostMapping("/logout")
  @Operation(summary = "Logout and revoke Cognito tokens")
  public ResponseEntity<ApiResponse<Void>> logout(HttpServletRequest request) {
    return message("Logged out", authService.logout(request));
  }
}
