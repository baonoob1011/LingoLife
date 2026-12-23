package com.lingolife.backend.auth.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;

public record LoginRequest(
    @NotBlank @Size(max = 254) @Schema(example = "learner@example.com") String identifier,
    @NotBlank
        @Size(max = 72)
        @Schema(
            format = "password",
            accessMode = Schema.AccessMode.WRITE_ONLY,
            example = "Example-password-123")
        String password) {
  @Schema(hidden = true)
  @AssertTrue(message = "Password must not exceed 72 UTF-8 bytes")
  public boolean isPasswordWithinByteLimit() {
    return password == null || password.getBytes(StandardCharsets.UTF_8).length <= 72;
  }

  @Override
  public String toString() {
    return "LoginRequest[redacted]";
  }
}
