package com.lingolife.backend.admin.service.impl;

import com.lingolife.backend.admin.config.AdminBootstrapProperties;
import com.lingolife.backend.admin.service.AdminBootstrapService;
import com.lingolife.backend.admin.service.CognitoGroupService;
import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.role.config.RbacBootstrapRunner;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.role.repository.RoleRepository;
import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.enums.UserStatus;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.user.service.UserPermissionService;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminCreateUserResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminGetUserResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminSetUserPasswordRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.MessageActionType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException;

@Service
@RequiredArgsConstructor
public class AdminBootstrapServiceImpl implements AdminBootstrapService {

  private static final Logger LOG = LoggerFactory.getLogger(AdminBootstrapServiceImpl.class);

  private final CognitoIdentityProviderClient cognito;

  private final CognitoProperties cognitoProperties;

  private final AdminBootstrapProperties adminProperties;

  private final CognitoGroupService cognitoGroupService;

  private final UserRepository userRepository;

  private final RoleRepository roleRepository;

  private final UserPermissionService userPermissionService;

  @Override
  @Transactional
  public void seedAdminAccount() {
    String email =
        adminProperties.email() == null ? "" : adminProperties.email().trim().toLowerCase();
    String password = adminProperties.password() == null ? "" : adminProperties.password();
    String displayName = adminProperties.resolvedDisplayName();

    if (email.isBlank() || password.isBlank()) {
      LOG.warn(
          "Skipping admin bootstrap seed because APP_BOOTSTRAP_ADMIN_EMAIL or APP_BOOTSTRAP_ADMIN_PASSWORD is blank");
      return;
    }

    String cognitoSub = ensureCognitoAdminUser(email, password, displayName);
    if (cognitoSub == null || cognitoSub.isBlank()) {
      return;
    }

    Role adminRole =
        roleRepository
            .findByCode(RbacBootstrapRunner.ROLE_ADMIN)
            .orElseThrow(() -> new AppException(ErrorCode.BOOTSTRAP_ROLE_MISSING));
    Role playerRole =
        roleRepository
            .findByCode(RbacBootstrapRunner.ROLE_PLAYER)
            .orElseThrow(() -> new AppException(ErrorCode.REGISTRATION_ROLE_MISSING));

    User user =
        userRepository
            .findByCognitoSub(cognitoSub)
            .orElseGet(
                () ->
                    userRepository
                        .findByEmailIgnoreCase(email)
                        .orElseGet(
                            () ->
                                User.builder()
                                    .cognitoSub(cognitoSub)
                                    .email(email)
                                    .displayName(displayName)
                                    .status(UserStatus.ACTIVE)
                                    .build()));

    user.setEmail(email);
    if (user.getDisplayName() == null || user.getDisplayName().isBlank()) {
      user.setDisplayName(displayName);
    }
    user.setStatus(UserStatus.ACTIVE);

    var roles = new HashSet<>(user.getRoles());
    roles.add(adminRole);
    roles.add(playerRole);
    user.setRoles(roles);

    User saved = userRepository.saveAndFlush(user);
    userPermissionService.evictUserPermissions(saved.getId());
    syncBootstrapCognitoGroups(email, adminRole, playerRole);
    LOG.info("Verified bootstrap ADMIN account for email={} (userId={})", email, saved.getId());
  }

  private void syncBootstrapCognitoGroups(String email, Role adminRole, Role playerRole) {
    try {
      cognitoGroupService.ensureGroup(adminRole.getCode(), adminRole.getDescription());
      cognitoGroupService.ensureGroup(playerRole.getCode(), playerRole.getDescription());
      cognitoGroupService.syncUserGroups(email, Set.of(adminRole.getCode(), playerRole.getCode()));
    } catch (AppException ex) {
      LOG.warn(
          "Could not sync Cognito groups for bootstrap admin email={}: {}", email, ex.getMessage());
    }
  }

  private String ensureCognitoAdminUser(String email, String password, String displayName) {
    if (cognitoProperties.userPoolId() == null || cognitoProperties.userPoolId().isBlank()) {
      LOG.warn("Skipping Cognito admin bootstrap because COGNITO_USER_POOL_ID is blank");
      return null;
    }
    try {
      AdminGetUserResponse existing =
          cognito.adminGetUser(
              AdminGetUserRequest.builder()
                  .userPoolId(cognitoProperties.userPoolId())
                  .username(email)
                  .build());
      String sub = extractAttribute(existing.userAttributes(), "sub");
      if (sub != null && !sub.isBlank()) {
        LOG.info("Bootstrap admin already exists in Cognito for email={}", email);
        return sub;
      }
      LOG.warn("Cognito admin user found for email={} without sub attribute", email);
      return null;
    } catch (UserNotFoundException notFound) {
      return createCognitoAdminUser(email, password, displayName);
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.error(
          "Failed to query Cognito during admin bootstrap for email={}: {}",
          email,
          ex.getMessage());
      return null;
    }
  }

  private String createCognitoAdminUser(String email, String password, String displayName) {
    try {
      AdminCreateUserResponse created =
          cognito.adminCreateUser(
              AdminCreateUserRequest.builder()
                  .userPoolId(cognitoProperties.userPoolId())
                  .username(email)
                  .messageAction(MessageActionType.SUPPRESS)
                  .userAttributes(
                      List.of(
                          AttributeType.builder().name("email").value(email).build(),
                          AttributeType.builder().name("email_verified").value("true").build(),
                          AttributeType.builder().name("name").value(displayName).build()))
                  .build());

      cognito.adminSetUserPassword(
          AdminSetUserPasswordRequest.builder()
              .userPoolId(cognitoProperties.userPoolId())
              .username(email)
              .password(password)
              .permanent(true)
              .build());

      String sub =
          created.user() == null ? null : extractAttribute(created.user().attributes(), "sub");
      if (sub == null || sub.isBlank()) {
        AdminGetUserResponse fetched =
            cognito.adminGetUser(
                AdminGetUserRequest.builder()
                    .userPoolId(cognitoProperties.userPoolId())
                    .username(email)
                    .build());
        sub = extractAttribute(fetched.userAttributes(), "sub");
      }
      LOG.info("Created bootstrap admin user in Cognito for email={}", email);
      return sub;
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.error(
          "Failed to create bootstrap admin user in Cognito for email={}: {}",
          email,
          ex.getMessage());
      return null;
    }
  }

  private static String extractAttribute(List<AttributeType> attributes, String name) {
    if (attributes == null) {
      return null;
    }
    for (AttributeType attr : attributes) {
      if (name.equals(attr.name())) {
        return attr.value();
      }
    }
    return null;
  }
}
