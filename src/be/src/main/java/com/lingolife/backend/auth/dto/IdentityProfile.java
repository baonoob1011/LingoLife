package com.lingolife.backend.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record IdentityProfile(
    @NotBlank @Email @Size(max = 254) String email,
    @NotBlank @Pattern(regexp = "[A-Za-z0-9_]{3,64}") String username,
    @NotBlank @Size(max = 120) String displayName) {}
