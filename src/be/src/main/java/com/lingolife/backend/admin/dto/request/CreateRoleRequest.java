package com.lingolife.backend.admin.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Set;

public record CreateRoleRequest(
    @NotBlank
        @Pattern(
            regexp = "^[A-Za-z0-9_-]{2,40}$",
            message = "Role code must be 2-40 characters using letters, numbers, _ or -")
        String code,
    @NotBlank @Size(max = 80) String name,
    @Size(max = 255) String description,
    Set<@NotBlank String> permissionCodes) {}
