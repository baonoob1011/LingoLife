package com.lingolife.backend.admin.dto.response;

import java.time.Instant;
import java.util.List;

public record AdminRoleResponse(
    Long id,
    String code,
    String name,
    String description,
    boolean systemRole,
    boolean active,
    List<String> permissions,
    Instant createdAt) {}
