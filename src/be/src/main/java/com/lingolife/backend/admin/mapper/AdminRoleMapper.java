package com.lingolife.backend.admin.mapper;

import com.lingolife.backend.admin.dto.response.AdminPermissionResponse;
import com.lingolife.backend.admin.dto.response.AdminRoleResponse;
import com.lingolife.backend.permission.entity.Permission;
import com.lingolife.backend.role.entity.Role;
import java.util.List;
import java.util.Set;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface AdminRoleMapper {

  @Mapping(
      target = "permissions",
      expression = "java(extractPermissionCodes(role.getPermissions()))")
  AdminRoleResponse toResponse(Role role);

  List<AdminRoleResponse> toResponses(List<Role> roles);

  AdminPermissionResponse toPermissionResponse(Permission permission);

  List<AdminPermissionResponse> toPermissionResponses(List<Permission> permissions);

  default List<String> extractPermissionCodes(Set<Permission> permissions) {
    if (permissions == null || permissions.isEmpty()) {
      return List.of();
    }
    return permissions.stream()
        .filter(Permission::isActive)
        .map(Permission::getCode)
        .sorted()
        .toList();
  }
}
