package com.lingolife.backend.character.controller;

import com.lingolife.backend.character.dto.request.SavePlayerCharacterRequest;
import com.lingolife.backend.character.dto.response.CosmeticItemResponse;
import com.lingolife.backend.character.dto.response.PlayerCharacterResponse;
import com.lingolife.backend.character.service.CharacterCustomizationService;
import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/player/character")
@RequiredArgsConstructor
@Tag(
    name = "Player Character",
    description = "Character gender, face, skin/eye colors, hair, and outfit customization")
public class PlayerCharacterController extends BaseController {

  private final CharacterCustomizationService characterCustomizationService;

  @GetMapping
  @PreAuthorize("hasAuthority('" + PermissionCodes.PROFILE_READ + "')")
  @Operation(summary = "Get current player's customized character appearance and equipment")
  public ResponseEntity<ApiResponse<PlayerCharacterResponse>> getOwnCharacter() {
    return ok(characterCustomizationService.getOwnCharacter());
  }

  @GetMapping("/cosmetics")
  @PreAuthorize("hasAuthority('" + PermissionCodes.PROFILE_READ + "')")
  @Operation(summary = "List all active cosmetic items (hair, top, bottom, shoes, accessory)")
  public ResponseEntity<ApiResponse<List<CosmeticItemResponse>>> listActiveCosmetics() {
    return ok(characterCustomizationService.listActiveCosmetics());
  }

  @PutMapping
  @PreAuthorize("hasAuthority('" + PermissionCodes.PROFILE_UPDATE + "')")
  @Operation(summary = "Save current player's customized character appearance and equipment")
  public ResponseEntity<ApiResponse<PlayerCharacterResponse>> saveOwnCharacter(
      @Valid @RequestBody SavePlayerCharacterRequest request) {
    return ok(characterCustomizationService.saveOwnCharacter(request));
  }
}
