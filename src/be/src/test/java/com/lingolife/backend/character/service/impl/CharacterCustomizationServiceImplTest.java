package com.lingolife.backend.character.service.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.avatar.dto.response.AvatarResponse;
import com.lingolife.backend.avatar.entity.Avatar;
import com.lingolife.backend.avatar.mapper.AvatarMapper;
import com.lingolife.backend.avatar.repository.AvatarRepository;
import com.lingolife.backend.character.dto.request.SavePlayerCharacterRequest;
import com.lingolife.backend.character.dto.response.PlayerCharacterResponse;
import com.lingolife.backend.character.entity.CharacterAppearance;
import com.lingolife.backend.character.entity.PlayerCharacter;
import com.lingolife.backend.character.helper.CharacterAppearanceHelper;
import com.lingolife.backend.character.helper.CharacterEquipmentHelper;
import com.lingolife.backend.character.mapper.CharacterMapper;
import com.lingolife.backend.character.repository.CharacterAppearanceRepository;
import com.lingolife.backend.character.repository.CharacterEquipmentRepository;
import com.lingolife.backend.character.repository.CosmeticItemRepository;
import com.lingolife.backend.character.repository.PlayerCharacterRepository;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.profile.entity.PlayerProfile;
import com.lingolife.backend.profile.repository.PlayerProfileRepository;
import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.service.CurrentUserService;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class CharacterCustomizationServiceImplTest {

  private CurrentUserService currentUserService;

  private PlayerCharacterRepository playerCharacterRepository;

  private CharacterAppearanceRepository characterAppearanceRepository;

  private CosmeticItemRepository cosmeticItemRepository;

  private CharacterEquipmentRepository characterEquipmentRepository;

  private PlayerProfileRepository playerProfileRepository;

  private AvatarRepository avatarRepository;

  private CharacterAppearanceHelper appearanceHelper;

  private CharacterEquipmentHelper equipmentHelper;

  private CharacterMapper characterMapper;

  private AvatarMapper avatarMapper;

  private CharacterCustomizationServiceImpl service;

  @BeforeEach
  void setUp() {
    currentUserService = mock(CurrentUserService.class);
    playerCharacterRepository = mock(PlayerCharacterRepository.class);
    characterAppearanceRepository = mock(CharacterAppearanceRepository.class);
    cosmeticItemRepository = mock(CosmeticItemRepository.class);
    characterEquipmentRepository = mock(CharacterEquipmentRepository.class);
    playerProfileRepository = mock(PlayerProfileRepository.class);
    avatarRepository = mock(AvatarRepository.class);
    appearanceHelper = new CharacterAppearanceHelper();
    equipmentHelper = new CharacterEquipmentHelper();
    characterMapper = mock(CharacterMapper.class);
    avatarMapper = mock(AvatarMapper.class);
    service =
        new CharacterCustomizationServiceImpl(
            currentUserService,
            playerCharacterRepository,
            characterAppearanceRepository,
            cosmeticItemRepository,
            characterEquipmentRepository,
            playerProfileRepository,
            avatarRepository,
            appearanceHelper,
            equipmentHelper,
            characterMapper,
            avatarMapper);
  }

  @Test
  void saveOwnCharacterPersistsSelectedAvatarAndSyncsPlayerProfile() {
    User user =
        User.builder().cognitoSub("sub-emma").email("emma@example.com").displayName("Emma").build();
    ReflectionTestUtils.setField(user, "id", 10L);

    Avatar emmaAvatar =
        Avatar.builder()
            .code("EXPLORER_CLASSIC")
            .name("Emma · Curious Learner")
            .modelUrl("/assets/3d/avatars/emma.glb")
            .thumbnailUrl("/assets/avatars/emma.webp")
            .build();
    ReflectionTestUtils.setField(emmaAvatar, "id", 1L);

    PlayerProfile profile = PlayerProfile.builder().user(user).characterName("OldName").build();

    when(currentUserService.requireCurrentUser()).thenReturn(user);
    when(playerProfileRepository.findByUserId(10L)).thenReturn(Optional.of(profile));
    when(playerCharacterRepository.findByUserId(10L)).thenReturn(Optional.empty());
    when(avatarRepository.findByIdAndActiveTrue(1L)).thenReturn(Optional.of(emmaAvatar));
    when(playerCharacterRepository.save(any(PlayerCharacter.class)))
        .thenAnswer(
            inv -> {
              PlayerCharacter saved = inv.getArgument(0);
              ReflectionTestUtils.setField(saved, "id", 20L);
              return saved;
            });
    when(characterAppearanceRepository.findByPlayerCharacterId(20L)).thenReturn(Optional.empty());
    when(characterAppearanceRepository.save(any(CharacterAppearance.class)))
        .thenAnswer(
            inv -> {
              CharacterAppearance saved = inv.getArgument(0);
              ReflectionTestUtils.setField(saved, "id", 30L);
              return saved;
            });
    when(characterEquipmentRepository.findAllByAppearanceIdOrderBySlotAsc(30L))
        .thenReturn(List.of());

    AvatarResponse avatarResponse =
        new AvatarResponse(
            1L,
            "EXPLORER_CLASSIC",
            "Emma · Curious Learner",
            null,
            "/assets/3d/avatars/emma.glb",
            "/assets/avatars/emma.webp");
    when(characterMapper.toCharacterResponse(any(), any(), any(), any()))
        .thenReturn(
            new PlayerCharacterResponse(
                20L, "Emma", "FEMALE", "#FDE2CC", "#634E34", avatarResponse, List.of()));

    PlayerCharacterResponse response =
        service.saveOwnCharacter(
            new SavePlayerCharacterRequest("Emma", "FEMALE", "#FDE2CC", "#634E34", Map.of(), 1L));

    assertNotNull(response.avatar());
    assertEquals("/assets/3d/avatars/emma.glb", response.avatar().modelUrl());
    assertEquals("/assets/avatars/emma.webp", response.avatar().thumbnailUrl());
    assertEquals(emmaAvatar, profile.getAvatar());
    assertEquals("Emma", profile.getCharacterName());
    assertTrue(profile.isCharacterConfigured());
    verify(playerProfileRepository).save(profile);
  }

  @Test
  void saveOwnCharacterRejectsUnknownAvatarId() {
    User user =
        User.builder().cognitoSub("sub-bad").email("bad@example.com").displayName("Bad").build();
    ReflectionTestUtils.setField(user, "id", 11L);

    when(currentUserService.requireCurrentUser()).thenReturn(user);
    when(playerProfileRepository.findByUserId(11L)).thenReturn(Optional.empty());
    when(playerCharacterRepository.findByUserId(11L)).thenReturn(Optional.empty());
    when(avatarRepository.findByIdAndActiveTrue(999L)).thenReturn(Optional.empty());

    AppException ex =
        assertThrows(
            AppException.class,
            () ->
                service.saveOwnCharacter(
                    new SavePlayerCharacterRequest(
                        "Test", "FEMALE", "#FDE2CC", "#634E34", Map.of(), 999L)));
    assertEquals(ErrorCode.AVATAR_NOT_FOUND, ex.getErrorCode());
  }
}
