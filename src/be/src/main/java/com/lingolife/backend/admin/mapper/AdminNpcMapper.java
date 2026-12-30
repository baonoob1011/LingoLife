package com.lingolife.backend.admin.mapper;

import com.lingolife.backend.admin.dto.response.AdminNpcKnowledgeResponse;
import com.lingolife.backend.admin.dto.response.AdminNpcResponse;
import com.lingolife.backend.npc.entity.Npc;
import com.lingolife.backend.npc.entity.NpcKnowledge;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface AdminNpcMapper {

  @Mapping(target = "roleCode", source = "role.roleCode")
  @Mapping(target = "sceneCode", source = "scene.code")
  @Mapping(target = "buildingCode", source = "building.code")
  AdminNpcResponse toResponse(Npc npc);

  @Mapping(target = "buildingCode", source = "building.code")
  @Mapping(target = "buildingName", source = "building.displayName")
  @Mapping(target = "roleCode", source = "role.roleCode")
  @Mapping(target = "npcCode", source = "npc.npcCode")
  @Mapping(target = "npcName", source = "npc.name")
  AdminNpcKnowledgeResponse toKnowledgeResponse(NpcKnowledge knowledge);
}
