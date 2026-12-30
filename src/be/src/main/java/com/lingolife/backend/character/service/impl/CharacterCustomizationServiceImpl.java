package com.lingolife.backend.character.service.impl;

import com.lingolife.backend.avatar.entity.Avatar;
import com.lingolife.backend.avatar.mapper.AvatarMapper;
import com.lingolife.backend.avatar.repository.AvatarRepository;
import com.lingolife.backend.character.dto.request.SavePlayerCharacterRequest;
import com.lingolife.backend.character.dto.response.CosmeticItemResponse;
import com.lingolife.backend.character.dto.response.PlayerCharacterResponse;
import com.lingolife.backend.character.entity.CharacterAppearance;
import com.lingolife.backend.character.entity.CharacterEquipment;
import com.lingolife.backend.character.entity.CosmeticItem;
import com.lingolife.backend.character.entity.PlayerCharacter;
import com.lingolife.backend.character.enums.CosmeticSlot;
import com.lingolife.backend.character.helper.CharacterAppearanceHelper;
import com.lingolife.backend.character.helper.CharacterEquipmentHelper;
import com.lingolife.backend.character.mapper.CharacterMapper;
import com.lingolife.backend.character.repository.CharacterAppearanceRepository;
import com.lingolife.backend.character.repository.CharacterEquipmentRepository;
import com.lingolife.backend.character.repository.CosmeticItemRepository;
import com.lingolife.backend.character.repository.PlayerCharacterRepository;
import com.lingolife.backend.character.service.CharacterCustomizationService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.profile.entity.PlayerProfile;
import com.lingolife.backend.profile.repository.PlayerProfileRepository;
import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.service.CurrentUserService;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CharacterCustomizationServiceImpl implements CharacterCustomizationService {

  private static final String DEFAULT_MODEL_KEY = "FEMALE";

  private static final String DEFAULT_SKIN_COLOR = "#FDE2CC";

  private static final String DEFAULT_EYE_COLOR = "#634E34";

  private final CurrentUserService currentUserService;

  private final PlayerCharacterRepository playerCharacterRepository;

  private final CharacterAppearanceRepository characterAppearanceRepository;

  private final CosmeticItemRepository cosmeticItemRepository;

  private final CharacterEquipmentRepository characterEquipmentRepository;

  private final PlayerProfileRepository playerProfileRepository;

  private final AvatarRepository avatarRepository;

  private final CharacterAppearanceHelper appearanceHelper;

  private final CharacterEquipmentHelper equipmentHelper;

  private final CharacterMapper characterMapper;

  private final AvatarMapper avatarMapper;

  @Override
  @Transactional(readOnly = true)
  public List<CosmeticItemResponse> listActiveCosmetics() {
    return characterMapper.toCosmeticResponses(
        cosmeticItemRepository.findAllByActiveTrueOrderBySlotAscIdAsc());
  }

  @Override
  @Transactional(readOnly = true)
  public PlayerCharacterResponse getOwnCharacter() {
    User user = currentUserService.requireCurrentUser();
    Optional<PlayerProfile> profileOpt = playerProfileRepository.findByUserId(user.getId());
    return playerCharacterRepository
        .findByUserId(user.getId())
        .map(
            character -> {
              CharacterAppearance appearance =
                  characterAppearanceRepository
                      .findByPlayerCharacterId(character.getId())
                      .orElseGet(
                          () ->
                              CharacterAppearance.builder()
                                  .playerCharacter(character)
                                  .skinColor(DEFAULT_SKIN_COLOR)
                                  .eyeColor(DEFAULT_EYE_COLOR)
                                  .build());
              List<CharacterEquipment> equipment =
                  appearance.getId() == null
                      ? List.of()
                      : characterEquipmentRepository.findAllByAppearanceIdOrderBySlotAsc(
                          appearance.getId());
              Avatar resolvedAvatar = resolveEffectiveAvatar(character.getAvatar(), profileOpt);
              return characterMapper.toCharacterResponse(
                  character, appearance, resolvedAvatar, equipment);
            })
        .orElseGet(
            () -> {
              Avatar resolvedAvatar = resolveEffectiveAvatar(null, profileOpt);
              return new PlayerCharacterResponse(
                  null,
                  user.getDisplayName() != null ? user.getDisplayName() : "Player",
                  DEFAULT_MODEL_KEY,
                  DEFAULT_SKIN_COLOR,
                  DEFAULT_EYE_COLOR,
                  resolvedAvatar != null ? avatarMapper.toResponse(resolvedAvatar) : null,
                  List.of());
            });
  }

  @Override
  @Transactional
  public PlayerCharacterResponse saveOwnCharacter(SavePlayerCharacterRequest request) {
    User user = currentUserService.requireCurrentUser();
    String displayName = request.displayName().trim();
    String modelKey = request.modelKey().trim().toUpperCase();
    Optional<PlayerProfile> profileOpt = playerProfileRepository.findByUserId(user.getId());
    Optional<PlayerCharacter> existingCharacterOpt =
        playerCharacterRepository.findByUserId(user.getId());

    Avatar selectedAvatar =
        resolveSelectedAvatar(
            request.avatarId(),
            existingCharacterOpt.map(PlayerCharacter::getAvatar).orElse(null),
            profileOpt);

    PlayerCharacter character =
        existingCharacterOpt
            .map(
                existing -> {
                  existing.setDisplayName(displayName);
                  existing.setModelKey(modelKey);
                  if (selectedAvatar != null) {
                    existing.setAvatar(selectedAvatar);
                  }
                  return playerCharacterRepository.save(existing);
                })
            .orElseGet(
                () ->
                    playerCharacterRepository.save(
                        PlayerCharacter.builder()
                            .user(user)
                            .displayName(displayName)
                            .modelKey(modelKey)
                            .avatar(selectedAvatar)
                            .build()));

    CharacterAppearance appearance =
        characterAppearanceRepository
            .findByPlayerCharacterId(character.getId())
            .orElseGet(
                () ->
                    characterAppearanceRepository.save(
                        CharacterAppearance.builder().playerCharacter(character).build()));

    appearanceHelper.updateColors(appearance, request.skinColor(), request.eyeColor());
    CharacterAppearance savedAppearance = characterAppearanceRepository.save(appearance);

    if (request.equipmentCodes() != null) {
      for (Map.Entry<CosmeticSlot, String> entry : request.equipmentCodes().entrySet()) {
        CosmeticSlot slot = entry.getKey();
        String code = entry.getValue();
        if (slot == null || code == null || code.isBlank()) {
          continue;
        }
        CosmeticItem item =
            cosmeticItemRepository
                .findByCodeAndActiveTrue(code.trim())
                .orElseThrow(() -> new AppException(ErrorCode.INVALID_REQUEST));
        if (item.getSlot() != slot) {
          throw new AppException(ErrorCode.INVALID_REQUEST);
        }
        characterEquipmentRepository
            .findByAppearanceIdAndSlot(savedAppearance.getId(), slot)
            .ifPresentOrElse(
                existing -> {
                  equipmentHelper.replaceItem(existing, item);
                  characterEquipmentRepository.save(existing);
                },
                () ->
                    characterEquipmentRepository.save(
                        equipmentHelper.equip(savedAppearance, item)));
      }
    }

    profileOpt.ifPresent(
        profile -> {
          profile.setCharacterName(displayName);
          if (selectedAvatar != null) {
            profile.setAvatar(selectedAvatar);
          }
          profile.setCharacterConfigured(true);
          playerProfileRepository.save(profile);
        });

    List<CharacterEquipment> savedEquipment =
        characterEquipmentRepository.findAllByAppearanceIdOrderBySlotAsc(savedAppearance.getId());
    return characterMapper.toCharacterResponse(
        character, savedAppearance, selectedAvatar, savedEquipment);
  }

  private Avatar resolveSelectedAvatar(
      Long requestedAvatarId, Avatar currentCharacterAvatar, Optional<PlayerProfile> profileOpt) {
    if (requestedAvatarId != null) {
      return avatarRepository
          .findByIdAndActiveTrue(requestedAvatarId)
          .orElseThrow(() -> new AppException(ErrorCode.AVATAR_NOT_FOUND));
    }
    return resolveEffectiveAvatar(currentCharacterAvatar, profileOpt);
  }

  private Avatar resolveEffectiveAvatar(
      Avatar currentCharacterAvatar, Optional<PlayerProfile> profileOpt) {
    if (currentCharacterAvatar != null) {
      return currentCharacterAvatar;
    }
    if (profileOpt.isPresent() && profileOpt.get().getAvatar() != null) {
      return profileOpt.get().getAvatar();
    }
    List<Avatar> activeAvatars = avatarRepository.findAllByActiveTrueOrderByIdAsc();
    return activeAvatars.isEmpty() ? null : activeAvatars.getFirst();
  }
}
