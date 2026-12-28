package com.lingolife.backend.player.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.player.dto.request.UpdatePlayerSettingsRequest;
import com.lingolife.backend.player.dto.response.PlayerSettingsResponse;
import com.lingolife.backend.player.entity.PlayerSettings;
import com.lingolife.backend.player.mapper.PlayerSettingsMapper;
import com.lingolife.backend.player.repository.PlayerSettingsRepository;
import com.lingolife.backend.player.service.PlayerSettingsService;
import com.lingolife.backend.profile.entity.PlayerProfile;
import com.lingolife.backend.profile.repository.PlayerProfileRepository;
import com.lingolife.backend.user.service.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PlayerSettingsServiceImpl implements PlayerSettingsService {

  private static final int MAX_VOLUME = 100;

  private static final double MAX_MOUSE_SENSITIVITY = 5.0;

  private final CurrentUserService currentUserService;

  private final PlayerProfileRepository playerProfileRepository;

  private final PlayerSettingsRepository playerSettingsRepository;

  private final PlayerSettingsMapper playerSettingsMapper;

  @Override
  @Transactional(readOnly = true)
  public PlayerSettingsResponse getOwnSettings() {
    return playerSettingsMapper.toResponse(findCurrentSettings());
  }

  @Override
  @Transactional
  public PlayerSettingsResponse updateOwnSettings(UpdatePlayerSettingsRequest request) {
    PlayerSettings settings = findCurrentSettings();
    validateVolume(request.masterVolume());
    validateVolume(request.musicVolume());
    validateVolume(request.soundVolume());
    validateVolume(request.voiceVolume());
    if (!Double.isFinite(request.mouseSensitivity())
        || request.mouseSensitivity() <= 0.0
        || request.mouseSensitivity() > MAX_MOUSE_SENSITIVITY) {
      throw new IllegalArgumentException("Mouse sensitivity must be in (0, 5]");
    }
    settings.setMasterVolume(request.masterVolume());
    settings.setMusicVolume(request.musicVolume());
    settings.setSoundVolume(request.soundVolume());
    settings.setVoiceVolume(request.voiceVolume());
    settings.setMouseSensitivity(request.mouseSensitivity());
    settings.setSubtitlesEnabled(request.subtitlesEnabled());
    if (request.interfaceLanguage() != null && !request.interfaceLanguage().isBlank()) {
      settings.setInterfaceLanguage(request.interfaceLanguage().trim());
    }
    return playerSettingsMapper.toResponse(playerSettingsRepository.save(settings));
  }

  private static void validateVolume(int volume) {
    if (volume < 0 || volume > MAX_VOLUME) {
      throw new IllegalArgumentException("Volume must be between 0 and 100");
    }
  }

  private PlayerSettings findCurrentSettings() {
    Long userId = currentUserService.requireCurrentUserId();
    PlayerProfile profile =
        playerProfileRepository
            .findByUserId(userId)
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
    return playerSettingsRepository
        .findByPlayerId(profile.getId())
        .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
  }
}
