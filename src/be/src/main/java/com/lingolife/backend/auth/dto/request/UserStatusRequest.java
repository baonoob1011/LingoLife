package com.lingolife.backend.auth.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record UserStatusRequest(
    @NotBlank
        @Pattern(regexp = "ACTIVE|INACTIVE|LOCKED")
        @Schema(
            example = "LOCKED",
            allowableValues = {"ACTIVE", "INACTIVE", "LOCKED"})
        String status) {}
