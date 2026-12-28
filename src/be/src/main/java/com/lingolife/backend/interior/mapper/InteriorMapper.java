package com.lingolife.backend.interior.mapper;

import com.lingolife.backend.interior.dto.response.InteriorDefinitionResponse;
import com.lingolife.backend.interior.dto.response.InteriorFloorResponse;
import com.lingolife.backend.interior.dto.response.InteriorInstanceResponse;
import com.lingolife.backend.interior.dto.response.InteriorPortalResponse;
import com.lingolife.backend.interior.dto.response.InteriorSceneResponse;
import com.lingolife.backend.interior.dto.response.InteriorZoneResponse;
import com.lingolife.backend.interior.entity.BuildingFloor;
import com.lingolife.backend.interior.entity.ObjectDefinition;
import com.lingolife.backend.interior.entity.ObjectInstance;
import com.lingolife.backend.interior.entity.SceneZone;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.entity.SceneTransition;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface InteriorMapper {
  @Mapping(target = "worldId", source = "world.id")
  @Mapping(target = "shellAssetUri", source = "shellAsset.uri")
  @Mapping(target = "shellAssetType", source = "shellAsset.assetType")
  @Mapping(target = "shellAssetStatus", source = "shellAsset.status")
  InteriorSceneResponse scene(Scene scene);

  InteriorFloorResponse floor(BuildingFloor floor);

  InteriorZoneResponse zone(SceneZone zone);

  @Mapping(target = "assetId", source = "asset.id")
  @Mapping(target = "assetUri", source = "asset.uri")
  @Mapping(target = "assetType", source = "asset.assetType")
  @Mapping(target = "assetStatus", source = "asset.status")
  InteriorDefinitionResponse definition(ObjectDefinition definition);

  @Mapping(target = "definitionId", source = "objectDefinition.id")
  @Mapping(target = "zoneId", source = "sceneZone.id")
  @Mapping(target = "parentId", source = "parentInstance.id")
  InteriorInstanceResponse instance(ObjectInstance instance);

  @Mapping(target = "targetSceneId", source = "toScene.id")
  InteriorPortalResponse portal(SceneTransition transition);
}
