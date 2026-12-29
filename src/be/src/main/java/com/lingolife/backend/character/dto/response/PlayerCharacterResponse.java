package com.lingolife.backend.character.dto.response;

import java.util.List;

public record PlayerCharacterResponse(
    Long id,
    String displayName,
    String modelKey,
    String skinColor,
    String eyeColor,
    List<CharacterEquipmentResponse> equipment) {}
