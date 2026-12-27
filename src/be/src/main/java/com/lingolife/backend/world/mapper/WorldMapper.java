package com.lingolife.backend.world.mapper;

import com.lingolife.backend.world.dto.response.SceneResponse;
import com.lingolife.backend.world.dto.response.SpawnPointResponse;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.entity.SpawnPoint;
import com.lingolife.backend.world.enums.WorldStatus;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring", imports = WorldStatus.class)
public interface WorldMapper {

  @Mapping(target = "worldId", source = "world.id")
  @Mapping(
      target = "active",
      expression =
          "java(scene.getStatus() == WorldStatus.ACTIVE"
              + " && scene.getWorld().getStatus() == WorldStatus.ACTIVE)")
  SceneResponse toSceneResponse(Scene scene);

  @Mapping(target = "sceneId", source = "scene.id")
  @Mapping(target = "worldId", source = "scene.world.id")
  @Mapping(target = "sceneCode", source = "scene.code")
  SpawnPointResponse toSpawnResponse(SpawnPoint spawnPoint);
}
