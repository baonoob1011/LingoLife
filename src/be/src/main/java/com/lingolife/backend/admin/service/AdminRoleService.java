package com.lingolife.backend.admin.service;

import com.lingolife.backend.admin.dto.request.CreateRoleRequest;
import com.lingolife.backend.admin.dto.request.UpdateRoleRequest;
import com.lingolife.backend.admin.dto.response.AdminPermissionResponse;
import com.lingolife.backend.admin.dto.response.AdminRoleResponse;
import java.util.List;

public interface AdminRoleService {

  List<AdminRoleResponse> listRoles();

  List<AdminPermissionResponse> listPermissions();

  AdminRoleResponse createRole(CreateRoleRequest request);

  AdminRoleResponse updateRole(Long roleId, UpdateRoleRequest request);

  void deleteRole(Long roleId);
}
