package com.lingolife.backend.checkpoint.mapper;

import com.lingolife.backend.checkpoint.dto.response.PlayerCheckpointResponse;
import com.lingolife.backend.checkpoint.entity.PlayerCheckpoint;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface PlayerCheckpointMapper {

  @Mapping(target = "playerId", source = "checkpoint.player.id")
  @Mapping(target = "sceneCode", source = "sceneCode")
  PlayerCheckpointResponse toResponse(PlayerCheckpoint checkpoint, String sceneCode);
}
