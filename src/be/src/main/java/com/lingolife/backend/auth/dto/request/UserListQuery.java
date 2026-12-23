package com.lingolife.backend.auth.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UserListQuery(
    @Min(0) @Schema(defaultValue = "0") Integer page,
    @Min(1) @Max(100) @Schema(defaultValue = "20") Integer size,
    @Size(max = 254) String search,
    @Pattern(regexp = "USER|ADMIN|MODERATOR") String role,
    @Pattern(regexp = "ACTIVE|INACTIVE|LOCKED") String status,
    @Pattern(regexp = "NOT_REQUIRED|PENDING|APPROVED|REJECTED") String approvalStatus,
    @Pattern(regexp = "createdAt|username|email|displayName|status|approvalStatus")
        @Schema(defaultValue = "createdAt")
        String sort,
    @Pattern(regexp = "asc|desc") @Schema(defaultValue = "desc") String direction) {
  public UserListQuery {
    page = page == null ? 0 : page;
    size = size == null ? 20 : size;
    sort = sort == null ? "createdAt" : sort;
    direction = direction == null ? "desc" : direction;
  }
}
