package com.lingolife.backend.auth.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;

public record RegisterRequest(
    @NotBlank @Email @Size(max = 254) @Schema(example = "learner@example.com") String email,
    @NotBlank @Pattern(regexp = "[A-Za-z0-9_]{3,64}") @Schema(example = "learner") String username,
    @NotBlank
        @Size(min = 8, max = 72)
        @Schema(
            format = "password",
            accessMode = Schema.AccessMode.WRITE_ONLY,
            example = "Example-password-123")
        String password,
    @NotBlank @Size(max = 120) @Schema(example = "Learner") String displayName,
    @NotBlank
        @Pattern(regexp = "USER|ADMIN|MODERATOR")
        @Schema(
            example = "USER",
            allowableValues = {"USER", "ADMIN", "MODERATOR"})
        String role) {
  @Schema(hidden = true)
  @AssertTrue(message = "Password must not exceed 72 UTF-8 bytes")
  public boolean isPasswordWithinByteLimit() {
    return password == null || password.getBytes(StandardCharsets.UTF_8).length <= 72;
  }

  @Override
  public String toString() {
    return "RegisterRequest[redacted]";
  }
}
