package com.lingolife.backend.profile.dto.request;

import com.lingolife.backend.common.enums.EnglishLevel;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record UpdatePlayerProfileRequest(
    @Size(min = 2, max = 40) String characterName,
    @Positive Long avatarId,
    EnglishLevel englishLevel,
    @Size(min = 2, max = 20) String preferredLanguage) {}
