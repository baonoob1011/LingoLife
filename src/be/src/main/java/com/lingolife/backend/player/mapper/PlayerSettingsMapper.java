package com.lingolife.backend.player.mapper;

import com.lingolife.backend.player.dto.response.PlayerSettingsResponse;
import com.lingolife.backend.player.entity.PlayerSettings;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface PlayerSettingsMapper {

  PlayerSettingsResponse toResponse(PlayerSettings settings);
}
