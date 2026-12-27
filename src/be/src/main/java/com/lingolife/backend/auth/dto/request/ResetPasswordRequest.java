package com.lingolife.backend.auth.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ResetPasswordRequest(
    @NotBlank @Email @Size(max = 254) String email,
    @NotBlank @Size(min = 4, max = 12) String code,
    @NotBlank @Size(min = 8, max = 128) String newPassword) {}
