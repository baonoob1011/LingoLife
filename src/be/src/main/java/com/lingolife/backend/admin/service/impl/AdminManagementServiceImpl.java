package com.lingolife.backend.admin.service.impl;

import com.lingolife.backend.admin.dto.request.UpdateUserRolesRequest;
import com.lingolife.backend.admin.dto.request.UpdateUserStatusRequest;
import com.lingolife.backend.admin.dto.response.AdminDashboardResponse;
import com.lingolife.backend.admin.dto.response.AdminUserResponse;
import com.lingolife.backend.admin.mapper.AdminUserMapper;
import com.lingolife.backend.admin.service.AdminManagementService;
import com.lingolife.backend.admin.service.CognitoGroupService;
import com.lingolife.backend.avatar.repository.AvatarRepository;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.role.config.RbacBootstrapRunner;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.role.repository.RoleRepository;
import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.enums.UserStatus;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.user.service.CurrentUserService;
import com.lingolife.backend.user.service.UserPermissionService;
import com.lingolife.backend.world.repository.BuildingRepository;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminManagementServiceImpl implements AdminManagementService {

  private final UserRepository userRepository;

  private final RoleRepository roleRepository;

  private final BuildingRepository buildingRepository;

  private final AvatarRepository avatarRepository;

  private final AdminUserMapper adminUserMapper;

  private final CognitoGroupService cognitoGroupService;

  private final CurrentUserService currentUserService;

  private final UserPermissionService userPermissionService;

  @Override
  @Transactional(readOnly = true)
  public AdminDashboardResponse getDashboardSummary() {
    long totalUsers = userRepository.count();
    long activeUsers = userRepository.countByStatus(UserStatus.ACTIVE);
    long suspendedUsers = userRepository.countByStatus(UserStatus.SUSPENDED);
    long adminUsers =
        userRepository.countByRoleCodeAndStatus(RbacBootstrapRunner.ROLE_ADMIN, UserStatus.ACTIVE);
    long totalBuildings = buildingRepository.count();
    long totalAvatars = avatarRepository.count();

    return new AdminDashboardResponse(
        totalUsers, activeUsers, suspendedUsers, adminUsers, totalBuildings, totalAvatars);
  }

  @Override
  @Transactional(readOnly = true)
  public List<AdminUserResponse> listUsers() {
    return adminUserMapper.toResponses(userRepository.findAllByOrderByIdAsc());
  }

  @Override
  @Transactional
  public AdminUserResponse updateUserStatus(Long userId, UpdateUserStatusRequest request) {
    Long actorId = currentUserService.requireCurrentUserId();
    User target =
        userRepository
            .findWithRolesById(userId)
            .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));

    UserStatus nextStatus = request.status();
    if (actorId.equals(target.getId()) && nextStatus != UserStatus.ACTIVE) {
      throw new AppException(ErrorCode.SELF_STATUS_CHANGE);
    }

    boolean isActiveAdmin =
        target.getStatus() == UserStatus.ACTIVE && hasRole(target, RbacBootstrapRunner.ROLE_ADMIN);
    if (isActiveAdmin && nextStatus != UserStatus.ACTIVE) {
      long activeAdmins =
          userRepository.countByRoleCodeAndStatus(
              RbacBootstrapRunner.ROLE_ADMIN, UserStatus.ACTIVE);
      if (activeAdmins <= 1) {
        throw new AppException(ErrorCode.LAST_ADMIN);
      }
    }

    target.setStatus(nextStatus);
    User saved = userRepository.save(target);
    userPermissionService.evictUserPermissions(saved.getId());
    return adminUserMapper.toResponse(saved);
  }

  @Override
  @Transactional
  public AdminUserResponse updateUserRoles(Long userId, UpdateUserRolesRequest request) {
    User target =
        userRepository
            .findWithRolesById(userId)
            .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));

    Set<Role> resolvedRoles = new HashSet<>();
    for (String rawCode : request.roleCodes()) {
      String code = rawCode.trim().toUpperCase(Locale.ROOT);
      Role role =
          roleRepository
              .findByCode(code)
              .filter(Role::isActive)
              .orElseThrow(() -> new AppException(ErrorCode.INVALID_REQUEST));
      resolvedRoles.add(role);
    }

    boolean hadAdmin = hasRole(target, RbacBootstrapRunner.ROLE_ADMIN);
    boolean keepsAdmin =
        resolvedRoles.stream().anyMatch(r -> RbacBootstrapRunner.ROLE_ADMIN.equals(r.getCode()));
    if (hadAdmin && !keepsAdmin && target.getStatus() == UserStatus.ACTIVE) {
      long activeAdmins =
          userRepository.countByRoleCodeAndStatus(
              RbacBootstrapRunner.ROLE_ADMIN, UserStatus.ACTIVE);
      if (activeAdmins <= 1) {
        throw new AppException(ErrorCode.LAST_ADMIN);
      }
    }

    target.setRoles(resolvedRoles);
    User saved = userRepository.save(target);
    userPermissionService.evictUserPermissions(saved.getId());

    Set<String> targetGroupNames = new HashSet<>();
    for (Role role : resolvedRoles) {
      cognitoGroupService.ensureGroup(role.getCode(), role.getDescription());
      targetGroupNames.add(role.getCode());
    }
    cognitoGroupService.syncUserGroups(saved.getEmail(), targetGroupNames);

    return adminUserMapper.toResponse(saved);
  }

  private static boolean hasRole(User user, String roleCode) {
    return user.getRoles().stream()
        .anyMatch(role -> role.isActive() && roleCode.equals(role.getCode()));
  }
}
