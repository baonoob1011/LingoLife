package com.lingolife.backend.character.service;

import com.lingolife.backend.character.dto.request.SavePlayerCharacterRequest;
import com.lingolife.backend.character.dto.response.CosmeticItemResponse;
import com.lingolife.backend.character.dto.response.PlayerCharacterResponse;
import java.util.List;

public interface CharacterCustomizationService {

  List<CosmeticItemResponse> listActiveCosmetics();

  PlayerCharacterResponse getOwnCharacter();

  PlayerCharacterResponse saveOwnCharacter(SavePlayerCharacterRequest request);
}
