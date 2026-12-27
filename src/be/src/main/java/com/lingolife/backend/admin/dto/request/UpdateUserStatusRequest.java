package com.lingolife.backend.admin.dto.request;

import com.lingolife.backend.user.enums.UserStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateUserStatusRequest(@NotNull UserStatus status) {}
