package com.lingolife.backend.admin.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.admin.dto.request.UpdateUserRolesRequest;
import com.lingolife.backend.admin.dto.request.UpdateUserStatusRequest;
import com.lingolife.backend.admin.dto.response.AdminDashboardResponse;
import com.lingolife.backend.admin.dto.response.AdminUserResponse;
import com.lingolife.backend.admin.mapper.AdminUserMapper;
import com.lingolife.backend.admin.service.impl.AdminManagementServiceImpl;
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
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.springframework.test.util.ReflectionTestUtils;

class AdminManagementServiceTest {

  private final UserRepository userRepository = mock(UserRepository.class);

  private final RoleRepository roleRepository = mock(RoleRepository.class);

  private final BuildingRepository buildingRepository = mock(BuildingRepository.class);

  private final AvatarRepository avatarRepository = mock(AvatarRepository.class);

  private final AdminUserMapper mapper = Mappers.getMapper(AdminUserMapper.class);

  private final CognitoGroupService cognitoGroupService = mock(CognitoGroupService.class);

  private final CurrentUserService currentUserService = mock(CurrentUserService.class);

  private final UserPermissionService userPermissionService = mock(UserPermissionService.class);

  private final AdminManagementServiceImpl service =
      new AdminManagementServiceImpl(
          userRepository,
          roleRepository,
          buildingRepository,
          avatarRepository,
          mapper,
          cognitoGroupService,
          currentUserService,
          userPermissionService);

  @Test
  void getDashboardSummaryAggregatesCounts() {
    when(userRepository.count()).thenReturn(12L);
    when(userRepository.countByStatus(UserStatus.ACTIVE)).thenReturn(10L);
    when(userRepository.countByStatus(UserStatus.SUSPENDED)).thenReturn(2L);
    when(userRepository.countByRoleCodeAndStatus(RbacBootstrapRunner.ROLE_ADMIN, UserStatus.ACTIVE))
        .thenReturn(1L);
    when(buildingRepository.count()).thenReturn(15L);
    when(avatarRepository.count()).thenReturn(6L);

    AdminDashboardResponse summary = service.getDashboardSummary();

    assertThat(summary.totalUsers()).isEqualTo(12L);
    assertThat(summary.activeUsers()).isEqualTo(10L);
    assertThat(summary.suspendedUsers()).isEqualTo(2L);
    assertThat(summary.adminUsers()).isEqualTo(1L);
    assertThat(summary.totalBuildings()).isEqualTo(15L);
    assertThat(summary.totalAvatars()).isEqualTo(6L);
  }

  @Test
  void updateUserStatusRejectsSelfSuspension() {
    User admin = buildUser(1L, "admin@test.com", UserStatus.ACTIVE, Set.of());
    when(currentUserService.requireCurrentUserId()).thenReturn(1L);
    when(userRepository.findWithRolesById(1L)).thenReturn(Optional.of(admin));

    assertThatThrownBy(
            () -> service.updateUserStatus(1L, new UpdateUserStatusRequest(UserStatus.SUSPENDED)))
        .isInstanceOf(AppException.class)
        .extracting(ex -> ((AppException) ex).getErrorCode())
        .isEqualTo(ErrorCode.SELF_STATUS_CHANGE);
  }

  @Test
  void updateUserRolesRejectsRemovingLastActiveAdmin() {
    Role adminRole = Role.builder().code(RbacBootstrapRunner.ROLE_ADMIN).name("Admin").build();
    Role playerRole = Role.builder().code(RbacBootstrapRunner.ROLE_PLAYER).name("Player").build();
    User admin = buildUser(2L, "admin@test.com", UserStatus.ACTIVE, Set.of(adminRole));

    when(userRepository.findWithRolesById(2L)).thenReturn(Optional.of(admin));
    when(roleRepository.findByCode(RbacBootstrapRunner.ROLE_PLAYER))
        .thenReturn(Optional.of(playerRole));
    when(userRepository.countByRoleCodeAndStatus(RbacBootstrapRunner.ROLE_ADMIN, UserStatus.ACTIVE))
        .thenReturn(1L);

    assertThatThrownBy(
            () -> service.updateUserRoles(2L, new UpdateUserRolesRequest(Set.of("PLAYER"))))
        .isInstanceOf(AppException.class)
        .extracting(ex -> ((AppException) ex).getErrorCode())
        .isEqualTo(ErrorCode.LAST_ADMIN);
  }

  @Test
  void updateUserRolesUpdatesRolesAndEvictsPermissionCache() {
    Role adminRole = Role.builder().code(RbacBootstrapRunner.ROLE_ADMIN).name("Admin").build();
    Role playerRole = Role.builder().code(RbacBootstrapRunner.ROLE_PLAYER).name("Player").build();
    User member = buildUser(3L, "player@test.com", UserStatus.ACTIVE, Set.of(playerRole));

    when(userRepository.findWithRolesById(3L)).thenReturn(Optional.of(member));
    when(roleRepository.findByCode(RbacBootstrapRunner.ROLE_ADMIN))
        .thenReturn(Optional.of(adminRole));
    when(roleRepository.findByCode(RbacBootstrapRunner.ROLE_PLAYER))
        .thenReturn(Optional.of(playerRole));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    AdminUserResponse response =
        service.updateUserRoles(3L, new UpdateUserRolesRequest(Set.of("ADMIN", "PLAYER")));

    assertThat(response.roles()).containsExactly("ADMIN", "PLAYER");
    verify(userPermissionService).evictUserPermissions(3L);
    verify(cognitoGroupService).syncUserGroups("player@test.com", Set.of("ADMIN", "PLAYER"));
  }

  private static User buildUser(Long id, String email, UserStatus status, Set<Role> roles) {
    User user =
        User.builder()
            .cognitoSub("sub-" + id)
            .email(email)
            .displayName("User " + id)
            .status(status)
            .roles(roles)
            .build();
    ReflectionTestUtils.setField(user, "id", id);
    return user;
  }
}
