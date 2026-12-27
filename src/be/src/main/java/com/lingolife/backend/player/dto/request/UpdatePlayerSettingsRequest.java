package com.lingolife.backend.player.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdatePlayerSettingsRequest(
    @Min(0) @Max(100) int masterVolume,
    @Min(0) @Max(100) int musicVolume,
    @Min(0) @Max(100) int soundVolume,
    @Min(0) @Max(100) int voiceVolume,
    @DecimalMin(value = "0.1") @DecimalMax(value = "5.0") double mouseSensitivity,
    boolean subtitlesEnabled,
    @NotBlank @Size(max = 20) String interfaceLanguage) {}
