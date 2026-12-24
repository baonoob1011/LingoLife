package com.lingolife.backend.auth.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record EnrollmentRequest(
    @NotBlank
        @Pattern(regexp = "USER|ADMIN|MODERATOR")
        @Schema(
            example = "USER",
            allowableValues = {"USER", "ADMIN", "MODERATOR"})
        String role) {}
