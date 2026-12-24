package com.lingolife.backend.auth.dto.response;

import java.time.OffsetDateTime;
import java.util.List;

public record AccountOverview(
    Long id,
    String email,
    String username,
    String displayName,
    String status,
    String approvalStatus,
    boolean emailVerified,
    OffsetDateTime createdAt,
    List<String> roles) {}
