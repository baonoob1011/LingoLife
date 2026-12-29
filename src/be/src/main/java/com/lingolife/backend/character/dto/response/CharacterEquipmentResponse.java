package com.lingolife.backend.character.dto.response;

import com.lingolife.backend.character.enums.CosmeticSlot;

public record CharacterEquipmentResponse(CosmeticSlot slot, CosmeticItemResponse item) {}
