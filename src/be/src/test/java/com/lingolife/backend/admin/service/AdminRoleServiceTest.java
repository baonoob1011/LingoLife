package com.lingolife.backend.admin.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.admin.dto.request.CreateRoleRequest;
import com.lingolife.backend.admin.dto.request.UpdateRoleRequest;
import com.lingolife.backend.admin.dto.response.AdminRoleResponse;
import com.lingolife.backend.admin.mapper.AdminRoleMapper;
import com.lingolife.backend.admin.service.impl.AdminRoleServiceImpl;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.permission.entity.Permission;
import com.lingolife.backend.permission.repository.PermissionRepository;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.role.repository.RoleRepository;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.user.service.UserPermissionService;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.springframework.test.util.ReflectionTestUtils;

class AdminRoleServiceTest {

  private final RoleRepository roleRepository = mock(RoleRepository.class);

  private final PermissionRepository permissionRepository = mock(PermissionRepository.class);

  private final UserRepository userRepository = mock(UserRepository.class);

  private final CognitoGroupService cognitoGroupService = mock(CognitoGroupService.class);

  private final UserPermissionService userPermissionService = mock(UserPermissionService.class);

  private final AdminRoleMapper mapper = Mappers.getMapper(AdminRoleMapper.class);

  private final AdminRoleServiceImpl service =
      new AdminRoleServiceImpl(
          roleRepository,
          permissionRepository,
          userRepository,
          cognitoGroupService,
          userPermissionService,
          mapper);

  @Test
  void createRoleCreatesCognitoGroupAndSavesDbRole() {
    Permission perm =
        Permission.builder().code("ADMIN_CONTENT_MANAGE").name("Manage Content").build();
    when(roleRepository.existsByCode("MODERATOR")).thenReturn(false);
    when(permissionRepository.findByCode("ADMIN_CONTENT_MANAGE")).thenReturn(Optional.of(perm));
    when(roleRepository.saveAndFlush(any(Role.class))).thenAnswer(inv -> inv.getArgument(0));

    AdminRoleResponse created =
        service.createRole(
            new CreateRoleRequest(
                "moderator", "Moderator", "Content moderator", Set.of("ADMIN_CONTENT_MANAGE")));

    verify(cognitoGroupService).ensureGroup("MODERATOR", "Content moderator");
    assertThat(created.code()).isEqualTo("MODERATOR");
    assertThat(created.name()).isEqualTo("Moderator");
    assertThat(created.systemRole()).isFalse();
    assertThat(created.permissions()).containsExactly("ADMIN_CONTENT_MANAGE");
  }

  @Test
  void updateRoleUpdatesCognitoGroupAndDbRole() {
    Role role =
        Role.builder()
            .code("MODERATOR")
            .name("Moderator")
            .description("Old")
            .systemRole(false)
            .build();
    ReflectionTestUtils.setField(role, "id", 10L);

    when(roleRepository.findWithPermissionsById(10L)).thenReturn(Optional.of(role));
    when(roleRepository.saveAndFlush(any(Role.class))).thenAnswer(inv -> inv.getArgument(0));

    AdminRoleResponse updated =
        service.updateRole(10L, new UpdateRoleRequest("Lead Mod", "Updated desc", true, Set.of()));

    verify(cognitoGroupService).updateGroup("MODERATOR", "Updated desc");
    assertThat(updated.name()).isEqualTo("Lead Mod");
    assertThat(updated.description()).isEqualTo("Updated desc");
  }

  @Test
  void deleteRoleRejectsSystemRole() {
    Role adminRole = Role.builder().code("ADMIN").name("Admin").systemRole(true).build();
    ReflectionTestUtils.setField(adminRole, "id", 1L);
    when(roleRepository.findWithPermissionsById(1L)).thenReturn(Optional.of(adminRole));

    assertThatThrownBy(() -> service.deleteRole(1L))
        .isInstanceOf(AppException.class)
        .extracting(ex -> ((AppException) ex).getErrorCode())
        .isEqualTo(ErrorCode.INVALID_REQUEST);

    verify(cognitoGroupService, never()).deleteGroup(any());
  }

  @Test
  void deleteRoleDeletesCognitoGroupAndDbRoleWhenUnused() {
    Role custom = Role.builder().code("TUTOR").name("Tutor").systemRole(false).build();
    ReflectionTestUtils.setField(custom, "id", 11L);
    when(roleRepository.findWithPermissionsById(11L)).thenReturn(Optional.of(custom));
    when(userRepository.countByRoleId(11L)).thenReturn(0L);

    service.deleteRole(11L);

    verify(cognitoGroupService).deleteGroup("TUTOR");
    verify(roleRepository).delete(custom);
  }
}
