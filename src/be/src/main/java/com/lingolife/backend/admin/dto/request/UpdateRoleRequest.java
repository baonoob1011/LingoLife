package com.lingolife.backend.admin.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Set;

public record UpdateRoleRequest(
    @NotBlank @Size(max = 80) String name,
    @Size(max = 255) String description,
    Boolean active,
    Set<@NotBlank String> permissionCodes) {}
