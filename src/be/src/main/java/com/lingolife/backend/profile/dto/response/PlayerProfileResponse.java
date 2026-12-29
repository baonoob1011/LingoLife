package com.lingolife.backend.profile.dto.response;

import com.lingolife.backend.avatar.dto.response.AvatarResponse;
import com.lingolife.backend.common.enums.EnglishLevel;

public record PlayerProfileResponse(
    Long id,
    Long userId,
    String characterName,
    EnglishLevel englishLevel,
    long totalXp,
    String preferredLanguage,
    AvatarResponse avatar,
    boolean characterConfigured) {}
