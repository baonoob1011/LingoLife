package com.lingolife.backend.admin.service.impl;

import com.lingolife.backend.admin.dto.request.CreateRoleRequest;
import com.lingolife.backend.admin.dto.request.UpdateRoleRequest;
import com.lingolife.backend.admin.dto.response.AdminPermissionResponse;
import com.lingolife.backend.admin.dto.response.AdminRoleResponse;
import com.lingolife.backend.admin.mapper.AdminRoleMapper;
import com.lingolife.backend.admin.service.AdminRoleService;
import com.lingolife.backend.admin.service.CognitoGroupService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.permission.entity.Permission;
import com.lingolife.backend.permission.repository.PermissionRepository;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.role.repository.RoleRepository;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.user.service.UserPermissionService;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminRoleServiceImpl implements AdminRoleService {

  private final RoleRepository roleRepository;

  private final PermissionRepository permissionRepository;

  private final UserRepository userRepository;

  private final CognitoGroupService cognitoGroupService;

  private final UserPermissionService userPermissionService;

  private final AdminRoleMapper adminRoleMapper;

  @Override
  @Transactional(readOnly = true)
  public List<AdminRoleResponse> listRoles() {
    return adminRoleMapper.toResponses(roleRepository.findAllByOrderByIdAsc());
  }

  @Override
  @Transactional(readOnly = true)
  public List<AdminPermissionResponse> listPermissions() {
    return adminRoleMapper.toPermissionResponses(permissionRepository.findByActiveTrue());
  }

  @Override
  @Transactional
  public AdminRoleResponse createRole(CreateRoleRequest request) {
    String code = request.code().trim().toUpperCase(Locale.ROOT);
    if (roleRepository.existsByCode(code)) {
      throw new AppException(ErrorCode.INVALID_REQUEST);
    }

    Set<Permission> permissions = resolvePermissions(request.permissionCodes());
    String description = request.description() == null ? "" : request.description().trim();

    cognitoGroupService.ensureGroup(code, description);

    Role role =
        Role.builder()
            .code(code)
            .name(request.name().trim())
            .description(description)
            .systemRole(false)
            .active(true)
            .permissions(permissions)
            .build();

    Role saved = roleRepository.saveAndFlush(role);
    userPermissionService.evictUserPermissions(null);
    return adminRoleMapper.toResponse(saved);
  }

  @Override
  @Transactional
  public AdminRoleResponse updateRole(Long roleId, UpdateRoleRequest request) {
    Role role =
        roleRepository
            .findWithPermissionsById(roleId)
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));

    if (role.isSystemRole() && Boolean.FALSE.equals(request.active())) {
      throw new AppException(ErrorCode.INVALID_REQUEST);
    }

    String description = request.description() == null ? "" : request.description().trim();
    role.setName(request.name().trim());
    role.setDescription(description);
    if (request.active() != null) {
      role.setActive(request.active());
    }
    if (request.permissionCodes() != null) {
      role.setPermissions(resolvePermissions(request.permissionCodes()));
    }

    cognitoGroupService.updateGroup(role.getCode(), description);

    Role saved = roleRepository.saveAndFlush(role);
    userPermissionService.evictUserPermissions(null);
    return adminRoleMapper.toResponse(saved);
  }

  @Override
  @Transactional
  public void deleteRole(Long roleId) {
    Role role =
        roleRepository
            .findWithPermissionsById(roleId)
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));

    if (role.isSystemRole()) {
      throw new AppException(ErrorCode.INVALID_REQUEST);
    }

    if (userRepository.countByRoleId(roleId) > 0) {
      throw new AppException(ErrorCode.INVALID_REQUEST);
    }

    cognitoGroupService.deleteGroup(role.getCode());
    roleRepository.delete(role);
  }

  private Set<Permission> resolvePermissions(Set<String> permissionCodes) {
    Set<Permission> resolved = new HashSet<>();
    if (permissionCodes == null || permissionCodes.isEmpty()) {
      return resolved;
    }
    for (String rawCode : permissionCodes) {
      String normalized = rawCode.trim().toUpperCase(Locale.ROOT);
      Permission perm =
          permissionRepository
              .findByCode(normalized)
              .filter(Permission::isActive)
              .orElseThrow(() -> new AppException(ErrorCode.INVALID_REQUEST));
      resolved.add(perm);
    }
    return resolved;
  }
}
