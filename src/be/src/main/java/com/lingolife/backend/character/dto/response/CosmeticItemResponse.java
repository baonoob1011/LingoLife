package com.lingolife.backend.character.dto.response;

import com.lingolife.backend.character.enums.CosmeticSlot;

public record CosmeticItemResponse(
    Long id, String code, String name, CosmeticSlot slot, String assetKey) {}
