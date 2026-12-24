package com.lingolife.backend.npc.mapper;

import com.lingolife.backend.npc.dto.response.NpcEmployeeResponse;
import com.lingolife.backend.npc.dto.response.NpcPromptProfileResponse;
import com.lingolife.backend.npc.entity.NpcEmployee;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface NpcMapper {
  @Mapping(target = "roleId", source = "role.id")
  @Mapping(target = "roleCode", source = "role.roleCode")
  @Mapping(target = "roleName", source = "role.roleName")
  NpcEmployeeResponse toEmployeeDto(NpcEmployee entity);

  @Mapping(target = "npcId", source = "id")
  @Mapping(target = "roleId", source = "role.id")
  @Mapping(target = "roleCode", source = "role.roleCode")
  @Mapping(target = "roleName", source = "role.roleName")
  @Mapping(target = "roleSystemPrompt", source = "role.systemPrompt")
  NpcPromptProfileResponse toPromptProfileDto(NpcEmployee entity);
}
