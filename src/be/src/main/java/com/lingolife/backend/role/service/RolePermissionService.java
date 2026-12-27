package com.lingolife.backend.role.service;

import com.lingolife.backend.permission.entity.Permission;
import com.lingolife.backend.role.entity.Role;

public interface RolePermissionService {
  void grantPermissions(Role role, Permission... permissions);
}
