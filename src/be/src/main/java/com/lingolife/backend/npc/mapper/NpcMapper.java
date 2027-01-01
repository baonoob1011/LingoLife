package com.lingolife.backend.npc.mapper;

import com.lingolife.backend.npc.dto.response.NpcDialogueScriptResponse;
import com.lingolife.backend.npc.dto.response.NpcResponse;
import com.lingolife.backend.npc.dto.response.NpcVectorResponse;
import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.npc.entity.NpcKnowledge;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface NpcMapper {

  @Mapping(target = "roleCode", source = "role.roleCode")
  @Mapping(target = "sceneId", source = "scene.id")
  @Mapping(target = "buildingId", source = "building.id")
  @Mapping(target = "position", expression = "java(toPosition(npc))")
  @Mapping(target = "rotation", expression = "java(toRotation(npc))")
  NpcResponse toResponse(Npc npc);

  @Mapping(target = "stage", source = "category")
  NpcDialogueScriptResponse toDialogueScriptResponse(NpcKnowledge knowledge);

  default NpcVectorResponse toPosition(Npc npc) {
    return new NpcVectorResponse(
        npc.getSpawnPoint().getPosX(),
        npc.getSpawnPoint().getPosY(),
        npc.getSpawnPoint().getPosZ());
  }

  default NpcVectorResponse toRotation(Npc npc) {
    return new NpcVectorResponse(
        npc.getSpawnPoint().getRotX(),
        npc.getSpawnPoint().getRotY(),
        npc.getSpawnPoint().getRotZ());
  }
}
