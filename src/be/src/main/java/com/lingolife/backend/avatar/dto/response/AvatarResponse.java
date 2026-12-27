package com.lingolife.backend.avatar.dto.response;

public record AvatarResponse(
    Long id, String code, String name, String description, String modelUrl, String thumbnailUrl) {}
