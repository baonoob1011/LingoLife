package com.lingolife.backend.auth.controller;

import com.lingolife.backend.auth.dto.request.ForgotPasswordRequest;
import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.dto.request.ResendVerificationRequest;
import com.lingolife.backend.auth.dto.request.ResetPasswordRequest;
import com.lingolife.backend.auth.dto.request.VerifyEmailRequest;
import com.lingolife.backend.auth.dto.response.AuthSessionResponse;
import com.lingolife.backend.auth.dto.response.RegisterResponse;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import com.lingolife.backend.auth.service.CognitoAuthService;
import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.provisioning.dto.response.PlayerBootstrapResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(
    name = "Authentication",
    description = "Cognito registration, verification, login, and profile")
public class CognitoAuthController extends BaseController {

  private final CognitoAuthService authService;

  @PostMapping("/register")
  @Operation(summary = "Register a new account with Cognito")
  public ResponseEntity<ApiResponse<RegisterResponse>> register(
      @Valid @RequestBody RegisterRequest request) {
    return created(authService.register(request));
  }

  @PostMapping("/verify-email")
  @Operation(summary = "Verify email address using Cognito confirmation code")
  public ResponseEntity<ApiResponse<Void>> verifyEmail(
      @Valid @RequestBody VerifyEmailRequest request) {
    authService.verifyEmail(request);
    return message("Email verified successfully");
  }

  @PostMapping("/resend-verification")
  @Operation(summary = "Resend Cognito email verification code")
  public ResponseEntity<ApiResponse<Void>> resendVerification(
      @Valid @RequestBody ResendVerificationRequest request) {
    authService.resendVerification(request);
    return message("Verification code resent");
  }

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

  @PostMapping("/forgot-password")
  @Operation(summary = "Initiate Cognito password reset")
  public ResponseEntity<ApiResponse<Void>> forgotPassword(
      @Valid @RequestBody ForgotPasswordRequest request) {
    authService.forgotPassword(request);
    return message("Password reset code sent if the account exists");
  }

  @PostMapping("/reset-password")
  @Operation(summary = "Confirm Cognito password reset with code")
  public ResponseEntity<ApiResponse<Void>> resetPassword(
      @Valid @RequestBody ResetPasswordRequest request) {
    authService.resetPassword(request);
    return message("Password updated successfully");
  }

  @GetMapping("/me")
  @Operation(summary = "Get current authenticated user and provisioned player profile")
  public ResponseEntity<ApiResponse<PlayerBootstrapResponse>> me() {
    return ok(authService.getCurrentUser());
  }
}
