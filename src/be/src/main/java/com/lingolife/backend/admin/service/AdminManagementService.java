package com.lingolife.backend.admin.service;

import com.lingolife.backend.admin.dto.request.UpdateUserRolesRequest;
import com.lingolife.backend.admin.dto.request.UpdateUserStatusRequest;
import com.lingolife.backend.admin.dto.response.AdminDashboardResponse;
import com.lingolife.backend.admin.dto.response.AdminUserResponse;
import java.util.List;

public interface AdminManagementService {

  AdminDashboardResponse getDashboardSummary();

  List<AdminUserResponse> listUsers();

  AdminUserResponse updateUserStatus(Long userId, UpdateUserStatusRequest request);

  AdminUserResponse updateUserRoles(Long userId, UpdateUserRolesRequest request);
}
