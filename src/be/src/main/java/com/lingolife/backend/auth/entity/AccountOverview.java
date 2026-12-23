package com.lingolife.backend.auth.entity;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record AccountOverview(
    UUID id,
    String email,
    String username,
    String displayName,
    String status,
    String approvalStatus,
    boolean emailVerified,
    OffsetDateTime createdAt,
    List<String> roles) {}
