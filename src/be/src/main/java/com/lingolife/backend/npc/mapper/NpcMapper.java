package com.lingolife.backend.npc.mapper;

import com.lingolife.backend.npc.dto.NpcEmployeeDto;
import com.lingolife.backend.npc.dto.NpcPromptProfileDto;
import com.lingolife.backend.npc.entity.NpcEmployee;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface NpcMapper {
  @Mapping(target = "roleId", source = "role.id")
  @Mapping(target = "roleCode", source = "role.roleCode")
  @Mapping(target = "roleName", source = "role.roleName")
  NpcEmployeeDto toEmployeeDto(NpcEmployee entity);

  @Mapping(target = "npcId", source = "id")
  @Mapping(target = "roleId", source = "role.id")
  @Mapping(target = "roleCode", source = "role.roleCode")
  @Mapping(target = "roleName", source = "role.roleName")
  @Mapping(target = "roleSystemPrompt", source = "role.systemPrompt")
  NpcPromptProfileDto toPromptProfileDto(NpcEmployee entity);
}
