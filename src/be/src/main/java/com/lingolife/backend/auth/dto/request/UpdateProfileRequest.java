package com.lingolife.backend.auth.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
    @NotBlank @Pattern(regexp = "[A-Za-z0-9_]{3,64}") @Schema(example = "learner") String username,
    @NotBlank @Size(max = 120) @Schema(example = "Learner") String displayName) {}
