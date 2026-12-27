package com.lingolife.backend.player.dto.response;

public record PlayerSettingsResponse(
    int masterVolume,
    int musicVolume,
    int soundVolume,
    int voiceVolume,
    double mouseSensitivity,
    boolean subtitlesEnabled,
    String interfaceLanguage) {}
