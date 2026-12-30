package com.lingolife.backend.character.dto.request;

import com.lingolife.backend.character.enums.CosmeticSlot;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Map;

public record SavePlayerCharacterRequest(
    @NotBlank @Size(min = 2, max = 40) String displayName,
    @NotBlank @Pattern(regexp = "^(MALE|FEMALE)$", message = "modelKey must be MALE or FEMALE")
        String modelKey,
    @NotBlank @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "skinColor must use #RRGGBB format")
        String skinColor,
    @NotBlank @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "eyeColor must use #RRGGBB format")
        String eyeColor,
    Map<CosmeticSlot, String> equipmentCodes,
    Long avatarId) {}
