package com.lingolife.backend.auth.controller;

import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.dto.request.UpdateProfileRequest;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import com.lingolife.backend.auth.service.AccountService;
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
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(
    name = "Authentication",
    description = "Registration, login, session management and current account")
@RequestMapping("/api/auth")
public class AuthController {
  private static final String REFRESH_COOKIE = "lingolife_refresh";
  private final AuthService auth;
  private final AccountService accounts;
  private final boolean secure;

  public AuthController(
      AuthService auth, AccountService accounts, @Value("${auth.cookie-secure}") boolean secure) {
    this.auth = auth;
    this.accounts = accounts;
    this.secure = secure;
  }

  @Operation(
      summary = "Get a CSRF token",
      description =
          "Execute first, then paste the response token into Authorize > csrfToken. The matching HttpOnly cookie is set automatically.")
  @GetMapping("/csrf")
  ResponseEntity<Map<String, String>> csrf(@Parameter(hidden = true) CsrfToken token) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .header(
            "Set-Cookie",
            ResponseCookie.from("XSRF-TOKEN", token.getToken())
                .httpOnly(true)
                .secure(secure)
                .sameSite("Strict")
                .path("/api")
                .build()
                .toString(),
            ResponseCookie.from("XSRF-TOKEN", "")
                .httpOnly(true)
                .secure(secure)
                .sameSite("Strict")
                .path("/api/auth")
                .maxAge(Duration.ZERO)
                .build()
                .toString())
        .body(Map.of("token", token.getToken(), "headerName", token.getHeaderName()));
  }

  @Operation(
      summary = "Register an account",
      description =
          "Registers USER with NOT_REQUIRED approval, or ADMIN/MODERATOR with PENDING approval. Pending accounts cannot log in. Does not log in automatically.")
  @SecurityRequirement(name = "csrfToken")
  @ApiResponse(responseCode = "201", description = "Account created")
  @ApiResponse(responseCode = "409", description = "Email or username already exists")
  @PostMapping("/register")
  ResponseEntity<AccountResponse> register(@Valid @RequestBody RegisterRequest request) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .cacheControl(CacheControl.noStore())
        .body(accounts.register(request));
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

  @Operation(
      summary = "Get the current account",
      description = "Authorize with the accessToken returned by login or refresh.")
  @SecurityRequirement(name = "bearerAuth")
  @GetMapping("/me")
  ResponseEntity<AccountResponse> me(@Parameter(hidden = true) @AuthenticationPrincipal Jwt jwt) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(accounts.account(UUID.fromString(jwt.getSubject())));
  }

  @Operation(
      summary = "Update the current account profile",
      description =
          "Send username and displayName. Unchanged values are accepted. Username uniqueness ignores case and excludes your own account; other account fields cannot be changed here.")
  @PatchMapping("/me")
  ResponseEntity<AccountResponse> updateProfile(
      @Parameter(hidden = true) @AuthenticationPrincipal Jwt jwt,
      @Valid @RequestBody UpdateProfileRequest request) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(accounts.updateProfile(UUID.fromString(jwt.getSubject()), request));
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
