package com.lingolife.backend.profile.service.impl;

import com.lingolife.backend.avatar.entity.Avatar;
import com.lingolife.backend.avatar.repository.AvatarRepository;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.profile.dto.request.UpdatePlayerProfileRequest;
import com.lingolife.backend.profile.dto.response.PlayerProfileResponse;
import com.lingolife.backend.profile.entity.PlayerProfile;
import com.lingolife.backend.profile.mapper.PlayerProfileMapper;
import com.lingolife.backend.profile.repository.PlayerProfileRepository;
import com.lingolife.backend.profile.service.PlayerProfileService;
import com.lingolife.backend.user.service.CurrentUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PlayerProfileServiceImpl implements PlayerProfileService {

  private final CurrentUserService currentUserService;

  private final PlayerProfileRepository playerProfileRepository;

  private final AvatarRepository avatarRepository;

  private final PlayerProfileMapper playerProfileMapper;

  @Override
  @Transactional(readOnly = true)
  public PlayerProfileResponse getOwnProfile() {
    Long userId = currentUserService.requireCurrentUserId();
    PlayerProfile profile =
        playerProfileRepository
            .findByUserId(userId)
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
    return playerProfileMapper.toResponse(profile);
  }

  @Override
  @Transactional
  public PlayerProfileResponse updateOwnProfile(UpdatePlayerProfileRequest request) {
    Long userId = currentUserService.requireCurrentUserId();
    PlayerProfile profile =
        playerProfileRepository
            .findByUserId(userId)
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));

    if (request.characterName() != null) {
      if (!request.characterName().isBlank()) {
        profile.setCharacterName(request.characterName().trim());
        profile.setCharacterConfigured(true);
      }
    }
    if (request.avatarId() != null) {
      Avatar avatar =
          avatarRepository
              .findByIdAndActiveTrue(request.avatarId())
              .orElseThrow(() -> new AppException(ErrorCode.AVATAR_NOT_FOUND));
      profile.setAvatar(avatar);
      profile.setCharacterConfigured(true);
    }
    if (request.englishLevel() != null) {
      profile.setEnglishLevel(request.englishLevel());
    }
    if (request.preferredLanguage() != null) {
      if (!request.preferredLanguage().isBlank()) {
        profile.setPreferredLanguage(request.preferredLanguage().trim());
      }
    }
    return playerProfileMapper.toResponse(playerProfileRepository.save(profile));
  }
}
