package com.lingolife.backend.admin.dto.response;

public record AdminPermissionResponse(
    Long id, String code, String name, String resource, String action, String description) {}
