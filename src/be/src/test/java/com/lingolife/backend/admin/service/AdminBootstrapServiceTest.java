package com.lingolife.backend.admin.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.admin.config.AdminBootstrapProperties;
import com.lingolife.backend.admin.service.impl.AdminBootstrapServiceImpl;
import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.role.config.RbacBootstrapRunner;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.role.repository.RoleRepository;
import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.enums.UserStatus;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.user.service.UserPermissionService;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminSetUserPasswordRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserType;

class AdminBootstrapServiceTest {

  private final CognitoIdentityProviderClient cognito = mock(CognitoIdentityProviderClient.class);

  private final CognitoProperties cognitoProperties =
      new CognitoProperties("ap-southeast-1", "pool-123", "client-123", "", "issuer", "jwks");

  private final CognitoGroupService cognitoGroupService = mock(CognitoGroupService.class);

  private final UserRepository userRepository = mock(UserRepository.class);

  private final RoleRepository roleRepository = mock(RoleRepository.class);

  private final UserPermissionService userPermissionService = mock(UserPermissionService.class);

  @Test
  void seedAdminAccountCreatesCognitoUserAndAssignsAdminRole() {
    AdminBootstrapProperties props =
        new AdminBootstrapProperties(true, "admin@lingolife.local", "Admin@123456", "System Admin");
    AdminBootstrapServiceImpl service =
        new AdminBootstrapServiceImpl(
            cognito,
            cognitoProperties,
            props,
            cognitoGroupService,
            userRepository,
            roleRepository,
            userPermissionService);

    when(cognito.adminGetUser(any(AdminGetUserRequest.class)))
        .thenThrow(UserNotFoundException.builder().message("Not found").build());
    when(cognito.listUsers(any(ListUsersRequest.class)))
        .thenReturn(ListUsersResponse.builder().users(List.of()).build());
    when(cognito.adminCreateUser(any(AdminCreateUserRequest.class)))
        .thenReturn(
            AdminCreateUserResponse.builder()
                .user(
                    UserType.builder()
                        .attributes(
                            List.of(
                                AttributeType.builder().name("sub").value("sub-admin-1").build()))
                        .build())
                .build());

    Role adminRole = Role.builder().code(RbacBootstrapRunner.ROLE_ADMIN).name("Admin").build();
    Role playerRole = Role.builder().code(RbacBootstrapRunner.ROLE_PLAYER).name("Player").build();
    when(roleRepository.findByCode(RbacBootstrapRunner.ROLE_ADMIN))
        .thenReturn(Optional.of(adminRole));
    when(roleRepository.findByCode(RbacBootstrapRunner.ROLE_PLAYER))
        .thenReturn(Optional.of(playerRole));
    when(userRepository.findByCognitoSub("sub-admin-1")).thenReturn(Optional.empty());
    when(userRepository.findByEmailIgnoreCase("admin@lingolife.local"))
        .thenReturn(Optional.empty());
    when(userRepository.saveAndFlush(any(User.class)))
        .thenAnswer(invocation -> invocation.getArgument(0));

    service.seedAdminAccount();

    verify(cognito).adminCreateUser(any(AdminCreateUserRequest.class));
    verify(cognito).adminSetUserPassword(any(AdminSetUserPasswordRequest.class));
    verify(cognitoGroupService)
        .syncUserGroups(
            "admin@lingolife.local",
            Set.of(RbacBootstrapRunner.ROLE_ADMIN, RbacBootstrapRunner.ROLE_PLAYER));

    ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
    verify(userRepository).saveAndFlush(captor.capture());
    User saved = captor.getValue();
    assertThat(saved.getCognitoSub()).isEqualTo("sub-admin-1");
    assertThat(saved.getEmail()).isEqualTo("admin@lingolife.local");
    assertThat(saved.getStatus()).isEqualTo(UserStatus.ACTIVE);
    assertThat(saved.getRoles())
        .extracting(Role::getCode)
        .containsExactlyInAnyOrder(RbacBootstrapRunner.ROLE_ADMIN, RbacBootstrapRunner.ROLE_PLAYER);
  }

  @Test
  void seedAdminAccountReusesExistingCognitoUser() {
    AdminBootstrapProperties props =
        new AdminBootstrapProperties(true, "admin@lingolife.local", "Admin@123456", "System Admin");
    AdminBootstrapServiceImpl service =
        new AdminBootstrapServiceImpl(
            cognito,
            cognitoProperties,
            props,
            cognitoGroupService,
            userRepository,
            roleRepository,
            userPermissionService);

    when(cognito.adminGetUser(any(AdminGetUserRequest.class)))
        .thenReturn(
            AdminGetUserResponse.builder()
                .userAttributes(
                    List.of(AttributeType.builder().name("sub").value("sub-existing").build()))
                .build());

    Role adminRole = Role.builder().code(RbacBootstrapRunner.ROLE_ADMIN).name("Admin").build();
    Role playerRole = Role.builder().code(RbacBootstrapRunner.ROLE_PLAYER).name("Player").build();
    when(roleRepository.findByCode(RbacBootstrapRunner.ROLE_ADMIN))
        .thenReturn(Optional.of(adminRole));
    when(roleRepository.findByCode(RbacBootstrapRunner.ROLE_PLAYER))
        .thenReturn(Optional.of(playerRole));

    User existing =
        User.builder()
            .cognitoSub("sub-existing")
            .email("admin@lingolife.local")
            .displayName("Existing Admin")
            .build();
    when(userRepository.findByCognitoSub("sub-existing")).thenReturn(Optional.of(existing));
    when(userRepository.saveAndFlush(any(User.class))).thenReturn(existing);

    service.seedAdminAccount();

    verify(cognito, never()).adminCreateUser(any(AdminCreateUserRequest.class));
    verify(cognito, never()).adminSetUserPassword(any(AdminSetUserPasswordRequest.class));
    assertThat(existing.getRoles())
        .extracting(Role::getCode)
        .contains(RbacBootstrapRunner.ROLE_ADMIN);
  }

  @Test
  void seedAdminAccountSyncsDeletedDbUserFromExistingCognitoEmailLookup() {
    AdminBootstrapProperties props =
        new AdminBootstrapProperties(true, "admin@lingolife.local", "", "System Admin");
    AdminBootstrapServiceImpl service =
        new AdminBootstrapServiceImpl(
            cognito,
            cognitoProperties,
            props,
            cognitoGroupService,
            userRepository,
            roleRepository,
            userPermissionService);

    when(cognito.adminGetUser(any(AdminGetUserRequest.class)))
        .thenThrow(UserNotFoundException.builder().message("Not found").build());
    when(cognito.listUsers(any(ListUsersRequest.class)))
        .thenReturn(
            ListUsersResponse.builder()
                .users(
                    List.of(
                        UserType.builder()
                            .username("cognito-uuid-admin")
                            .enabled(true)
                            .attributes(
                                List.of(
                                    AttributeType.builder()
                                        .name("sub")
                                        .value("sub-cognito-uuid")
                                        .build(),
                                    AttributeType.builder()
                                        .name("email")
                                        .value("Admin@LingoLife.local")
                                        .build(),
                                    AttributeType.builder()
                                        .name("name")
                                        .value("Cognito Admin")
                                        .build()))
                            .build()))
                .build());

    Role adminRole = Role.builder().code(RbacBootstrapRunner.ROLE_ADMIN).name("Admin").build();
    Role playerRole = Role.builder().code(RbacBootstrapRunner.ROLE_PLAYER).name("Player").build();
    when(roleRepository.findByCode(RbacBootstrapRunner.ROLE_ADMIN))
        .thenReturn(Optional.of(adminRole));
    when(roleRepository.findByCode(RbacBootstrapRunner.ROLE_PLAYER))
        .thenReturn(Optional.of(playerRole));
    when(userRepository.findByCognitoSub("sub-cognito-uuid")).thenReturn(Optional.empty());
    when(userRepository.findByEmailIgnoreCase("admin@lingolife.local"))
        .thenReturn(Optional.empty());
    when(userRepository.saveAndFlush(any(User.class)))
        .thenAnswer(invocation -> invocation.getArgument(0));

    service.seedAdminAccount();

    verify(cognito, never()).adminCreateUser(any(AdminCreateUserRequest.class));
    verify(cognito, never()).adminSetUserPassword(any(AdminSetUserPasswordRequest.class));
    verify(cognitoGroupService)
        .syncUserGroups(
            "cognito-uuid-admin",
            Set.of(RbacBootstrapRunner.ROLE_ADMIN, RbacBootstrapRunner.ROLE_PLAYER));

    ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
    verify(userRepository).saveAndFlush(captor.capture());
    User saved = captor.getValue();
    assertThat(saved.getCognitoSub()).isEqualTo("sub-cognito-uuid");
    assertThat(saved.getEmail()).isEqualTo("admin@lingolife.local");
    assertThat(saved.getDisplayName()).isEqualTo("Cognito Admin");
    assertThat(saved.getStatus()).isEqualTo(UserStatus.ACTIVE);
    assertThat(saved.getRoles())
        .extracting(Role::getCode)
        .containsExactlyInAnyOrder(RbacBootstrapRunner.ROLE_ADMIN, RbacBootstrapRunner.ROLE_PLAYER);
  }

  @Test
  void seedAdminAccountSkipsWhenCredentialsMissing() {
    AdminBootstrapProperties props = new AdminBootstrapProperties(true, "", "", "System Admin");
    AdminBootstrapServiceImpl service =
        new AdminBootstrapServiceImpl(
            cognito,
            cognitoProperties,
            props,
            cognitoGroupService,
            userRepository,
            roleRepository,
            userPermissionService);

    service.seedAdminAccount();

    verify(cognito, never()).adminGetUser(any(AdminGetUserRequest.class));
    verify(userRepository, never()).saveAndFlush(any(User.class));
  }
}
