package com.lingolife.backend.player.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.lingolife.backend.player.dto.request.UpdatePlayerSettingsRequest;
import com.lingolife.backend.player.entity.PlayerSettings;
import com.lingolife.backend.player.mapper.PlayerSettingsMapper;
import com.lingolife.backend.player.repository.PlayerSettingsRepository;
import com.lingolife.backend.player.service.impl.PlayerSettingsServiceImpl;
import com.lingolife.backend.profile.entity.PlayerProfile;
import com.lingolife.backend.profile.repository.PlayerProfileRepository;
import com.lingolife.backend.user.service.CurrentUserService;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PlayerSettingsServiceTest {
  private final CurrentUserService currentUser = mock(CurrentUserService.class);

  private final PlayerProfileRepository profiles = mock(PlayerProfileRepository.class);

  private final PlayerSettingsRepository settingsRepository = mock(PlayerSettingsRepository.class);

  private final PlayerSettingsMapper mapper = mock(PlayerSettingsMapper.class);

  private final PlayerSettings settings = PlayerSettings.builder().build();

  private final PlayerSettingsService service =
      new PlayerSettingsServiceImpl(currentUser, profiles, settingsRepository, mapper);

  @BeforeEach
  void setUp() {
    PlayerProfile profile = mock(PlayerProfile.class);
    when(currentUser.requireCurrentUserId()).thenReturn(1L);
    when(profile.getId()).thenReturn(2L);
    when(profiles.findByUserId(1L)).thenReturn(Optional.of(profile));
    when(settingsRepository.findByPlayerId(2L)).thenReturn(Optional.of(settings));
    when(settingsRepository.save(settings)).thenReturn(settings);
  }

  @Test
  void validatesAndNormalizesBeforeUpdating() {
    service.updateOwnSettings(
        new UpdatePlayerSettingsRequest(0, 100, 30, 40, 1.5, false, " vi-VN "));
    assertEquals(0, settings.getMasterVolume());
    assertEquals(100, settings.getMusicVolume());
    assertEquals(1.5, settings.getMouseSensitivity());
    assertEquals("vi-VN", settings.getInterfaceLanguage());
  }

  @Test
  void rejectsInvalidValuesWithoutPartiallyUpdating() {
    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.updateOwnSettings(
                new UpdatePlayerSettingsRequest(10, 101, 30, 40, 1, true, "en")));
    assertThrows(
        IllegalArgumentException.class,
        () ->
            service.updateOwnSettings(
                new UpdatePlayerSettingsRequest(10, 20, 30, 40, Double.NaN, true, "en")));
    assertEquals(100, settings.getMasterVolume());
    assertEquals("en-US", settings.getInterfaceLanguage());
  }

  @Test
  void blankLanguageLeavesExistingValue() {
    service.updateOwnSettings(new UpdatePlayerSettingsRequest(10, 20, 30, 40, 1, true, " "));
    assertEquals("en-US", settings.getInterfaceLanguage());
  }
}
