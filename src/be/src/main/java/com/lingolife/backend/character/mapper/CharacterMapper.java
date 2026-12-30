package com.lingolife.backend.character.mapper;

import com.lingolife.backend.avatar.entity.Avatar;
import com.lingolife.backend.avatar.mapper.AvatarMapper;
import com.lingolife.backend.character.dto.response.CharacterEquipmentResponse;
import com.lingolife.backend.character.dto.response.CosmeticItemResponse;
import com.lingolife.backend.character.dto.response.PlayerCharacterResponse;
import com.lingolife.backend.character.entity.CharacterAppearance;
import com.lingolife.backend.character.entity.CharacterEquipment;
import com.lingolife.backend.character.entity.CosmeticItem;
import com.lingolife.backend.character.entity.PlayerCharacter;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring", uses = AvatarMapper.class)
public interface CharacterMapper {

  CosmeticItemResponse toCosmeticResponse(CosmeticItem item);

  List<CosmeticItemResponse> toCosmeticResponses(List<CosmeticItem> items);

  @Mapping(target = "item", source = "cosmeticItem")
  CharacterEquipmentResponse toEquipmentResponse(CharacterEquipment equipment);

  List<CharacterEquipmentResponse> toEquipmentResponses(List<CharacterEquipment> equipment);

  @Mapping(target = "id", source = "character.id")
  @Mapping(target = "displayName", source = "character.displayName")
  @Mapping(target = "modelKey", source = "character.modelKey")
  @Mapping(target = "skinColor", source = "appearance.skinColor")
  @Mapping(target = "eyeColor", source = "appearance.eyeColor")
  @Mapping(target = "avatar", source = "avatar")
  @Mapping(target = "equipment", source = "equipment")
  PlayerCharacterResponse toCharacterResponse(
      PlayerCharacter character,
      CharacterAppearance appearance,
      Avatar avatar,
      List<CharacterEquipment> equipment);
}
