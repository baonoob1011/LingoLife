package com.lingolife.backend.admin.mapper;

import com.lingolife.backend.admin.dto.response.AdminUserResponse;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.user.entity.User;
import java.util.List;
import java.util.Set;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface AdminUserMapper {

  @Mapping(target = "roles", expression = "java(extractRoleCodes(user.getRoles()))")
  AdminUserResponse toResponse(User user);

  List<AdminUserResponse> toResponses(List<User> users);

  default List<String> extractRoleCodes(Set<Role> roles) {
    if (roles == null || roles.isEmpty()) {
      return List.of();
    }
    return roles.stream().filter(Role::isActive).map(Role::getCode).sorted().toList();
  }
}
