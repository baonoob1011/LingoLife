package com.lingolife.backend.auth.controller;

import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import com.lingolife.backend.auth.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication")
@ConditionalOnProperty(name = "auth.provider", havingValue = "local", matchIfMissing = true)
public class LocalAuthController {
  private static final String REFRESH_COOKIE = "lingolife_refresh";
  private final AuthService auth;
  private final boolean secure;

  public LocalAuthController(AuthService auth, @Value("${auth.cookie-secure}") boolean secure) {
    this.auth = auth;
    this.secure = secure;
  }

  @Operation(
      summary = "Log in",
      description =
          "Accepts an email or username. Returns an access JWT and sets the HttpOnly refresh cookie.")
  @SecurityRequirement(name = "csrfToken")
  @PostMapping("/login")
  ResponseEntity<TokenResponse> login(@Valid @RequestBody LoginRequest request) {
    return tokens(auth.login(request));
  }

  @Operation(
      summary = "Refresh access credentials",
      description =
          "Uses the browser refresh cookie and rotates it. Reusing an old refresh token revokes the session.")
  @SecurityRequirement(name = "csrfToken")
  @PostMapping("/refresh")
  ResponseEntity<TokenResponse> refresh(
      @Parameter(hidden = true) @CookieValue(value = REFRESH_COOKIE, required = false)
          String credential) {
    return tokens(auth.refresh(credential));
  }

  @Operation(
      summary = "Log out of the current session",
      description =
          "Revokes the session identified by the browser refresh cookie and clears that cookie.")
  @SecurityRequirement(name = "csrfToken")
  @ApiResponse(responseCode = "204", description = "Logged out")
  @PostMapping("/logout")
  ResponseEntity<Void> logout(
      @Parameter(hidden = true) @CookieValue(value = REFRESH_COOKIE, required = false)
          String credential) {
    auth.logout(credential);
    return ResponseEntity.noContent().header("Set-Cookie", cookie("", Duration.ZERO)).build();
  }

  private ResponseEntity<TokenResponse> tokens(AuthService.LoginResult result) {
    Duration remaining = Duration.between(OffsetDateTime.now(ZoneOffset.UTC), result.expiresAt());
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .header("Set-Cookie", cookie(result.refreshToken(), remaining))
        .body(result.token());
  }

  private String cookie(String value, Duration age) {
    return ResponseCookie.from(REFRESH_COOKIE, value)
        .httpOnly(true)
        .secure(secure)
        .sameSite("Strict")
        .path("/api/auth")
        .maxAge(age)
        .build()
        .toString();
  }
}
