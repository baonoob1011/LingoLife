package com.lingolife.backend.admin.mapper;

import com.lingolife.backend.admin.dto.response.AdminNpcResponse;
import com.lingolife.backend.npc.entity.Npc;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface AdminNpcMapper {

  @Mapping(target = "roleCode", source = "role.roleCode")
  @Mapping(target = "sceneCode", source = "scene.code")
  @Mapping(target = "buildingCode", source = "building.code")
  AdminNpcResponse toResponse(Npc npc);
}
