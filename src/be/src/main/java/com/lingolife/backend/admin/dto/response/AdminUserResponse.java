package com.lingolife.backend.admin.dto.response;

import com.lingolife.backend.user.enums.UserStatus;
import java.time.Instant;
import java.util.List;

public record AdminUserResponse(
    Long id,
    String email,
    String displayName,
    UserStatus status,
    List<String> roles,
    Instant lastLoginAt,
    Instant createdAt) {}
