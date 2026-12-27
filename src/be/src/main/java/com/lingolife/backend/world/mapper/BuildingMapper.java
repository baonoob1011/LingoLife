package com.lingolife.backend.world.mapper;

import com.lingolife.backend.world.dto.response.BuildingEntranceResponse;
import com.lingolife.backend.world.dto.response.BuildingResponse;
import com.lingolife.backend.world.entity.Building;
import com.lingolife.backend.world.entity.BuildingEntrance;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface BuildingMapper {
  @Mapping(target = "buildingTypeCode", source = "buildingType.code")
  @Mapping(target = "worldId", source = "world.id")
  @Mapping(target = "worldCode", source = "world.code")
  @Mapping(target = "zoneCode", source = "zone.code")
  BuildingResponse toResponse(Building building);

  @Mapping(target = "targetSceneCode", source = "targetScene.code")
  @Mapping(target = "targetSceneId", source = "targetScene.id")
  @Mapping(target = "targetSpawnPointCode", source = "targetSpawnPoint.code")
  BuildingEntranceResponse toResponse(BuildingEntrance entrance);
}
