package com.lingolife.backend.character.dto.response;

import com.lingolife.backend.avatar.dto.response.AvatarResponse;
import java.util.List;

public record PlayerCharacterResponse(
    Long id,
    String displayName,
    String modelKey,
    String skinColor,
    String eyeColor,
    AvatarResponse avatar,
    List<CharacterEquipmentResponse> equipment) {}
