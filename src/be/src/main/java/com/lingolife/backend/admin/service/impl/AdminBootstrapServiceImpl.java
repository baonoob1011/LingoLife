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
import java.util.Locale;
import java.util.Optional;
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
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ListUsersResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.MessageActionType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UsernameExistsException;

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

  private record CognitoUserSnapshot(
      String username, String sub, String email, String displayName, boolean enabled) {}

  @Override
  @Transactional
  public void seedAdminAccount() {
    String email =
        adminProperties.email() == null
            ? ""
            : adminProperties.email().trim().toLowerCase(Locale.ROOT);
    String password = adminProperties.password() == null ? "" : adminProperties.password();
    String fallbackDisplayName = adminProperties.resolvedDisplayName();

    if (email.isBlank()) {
      LOG.warn("Skipping admin bootstrap seed because APP_BOOTSTRAP_ADMIN_EMAIL is blank");
      return;
    }

    CognitoUserSnapshot snapshot = ensureCognitoAdminUser(email, password, fallbackDisplayName);
    if (snapshot == null || snapshot.sub() == null || snapshot.sub().isBlank()) {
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

    UserStatus syncedStatus = snapshot.enabled() ? UserStatus.ACTIVE : UserStatus.INACTIVE;
    User user =
        userRepository
            .findByCognitoSub(snapshot.sub())
            .orElseGet(
                () ->
                    userRepository
                        .findByEmailIgnoreCase(snapshot.email())
                        .orElseGet(
                            () ->
                                User.builder()
                                    .cognitoSub(snapshot.sub())
                                    .email(snapshot.email())
                                    .displayName(snapshot.displayName())
                                    .status(syncedStatus)
                                    .build()));

    user.setEmail(snapshot.email());
    user.setDisplayName(snapshot.displayName());
    user.setStatus(syncedStatus);

    var roles = new HashSet<>(user.getRoles());
    roles.add(adminRole);
    roles.add(playerRole);
    user.setRoles(roles);

    User saved = userRepository.saveAndFlush(user);
    userPermissionService.evictUserPermissions(saved.getId());
    syncBootstrapCognitoGroups(snapshot.username(), adminRole, playerRole);
    LOG.info(
        "Synced bootstrap ADMIN account from Cognito for email={} (username={}, userId={})",
        snapshot.email(),
        snapshot.username(),
        saved.getId());
  }

  private void syncBootstrapCognitoGroups(String cognitoUsername, Role adminRole, Role playerRole) {
    try {
      cognitoGroupService.ensureGroup(adminRole.getCode(), adminRole.getDescription());
      cognitoGroupService.ensureGroup(playerRole.getCode(), playerRole.getDescription());
      cognitoGroupService.syncUserGroups(
          cognitoUsername, Set.of(adminRole.getCode(), playerRole.getCode()));
    } catch (AppException ex) {
      LOG.warn(
          "Could not sync Cognito groups for bootstrap admin username={}: {}",
          cognitoUsername,
          ex.getMessage());
    }
  }

  private CognitoUserSnapshot ensureCognitoAdminUser(
      String email, String password, String fallbackDisplayName) {
    if (cognitoProperties.userPoolId() == null || cognitoProperties.userPoolId().isBlank()) {
      LOG.warn("Skipping Cognito admin bootstrap because COGNITO_USER_POOL_ID is blank");
      return null;
    }

    Optional<CognitoUserSnapshot> existing = findExistingCognitoUser(email, fallbackDisplayName);
    if (existing.isPresent()) {
      LOG.info(
          "Bootstrap admin already exists in Cognito for email={} (username={}); syncing to database",
          existing.get().email(),
          existing.get().username());
      return existing.get();
    }

    if (password.isBlank()) {
      LOG.warn(
          "Bootstrap admin email={} does not exist in Cognito and APP_BOOTSTRAP_ADMIN_PASSWORD is blank",
          email);
      return null;
    }
    return createCognitoAdminUser(email, password, fallbackDisplayName);
  }

  private Optional<CognitoUserSnapshot> findExistingCognitoUser(
      String email, String fallbackDisplayName) {
    try {
      AdminGetUserResponse direct =
          cognito.adminGetUser(
              AdminGetUserRequest.builder()
                  .userPoolId(cognitoProperties.userPoolId())
                  .username(email)
                  .build());
      String resolvedUsername =
          direct.username() != null && !direct.username().isBlank() ? direct.username() : email;
      boolean enabled = direct.enabled() == null || direct.enabled();
      return toSnapshot(
          resolvedUsername, direct.userAttributes(), enabled, email, fallbackDisplayName);
    } catch (UserNotFoundException notFound) {
      return findCognitoUserByEmailFilter(email, fallbackDisplayName);
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.error(
          "Failed to query Cognito during admin bootstrap for email={}: {}",
          email,
          ex.getMessage());
      return Optional.empty();
    }
  }

  private Optional<CognitoUserSnapshot> findCognitoUserByEmailFilter(
      String email, String fallbackDisplayName) {
    try {
      String escapedEmail = email.replace("\\", "\\\\").replace("\"", "\\\"");
      ListUsersResponse response =
          cognito.listUsers(
              ListUsersRequest.builder()
                  .userPoolId(cognitoProperties.userPoolId())
                  .filter("email = \"" + escapedEmail + "\"")
                  .limit(1)
                  .build());
      if (response == null || response.users() == null || response.users().isEmpty()) {
        return Optional.empty();
      }
      UserType matched = response.users().getFirst();
      String resolvedUsername =
          matched.username() != null && !matched.username().isBlank() ? matched.username() : email;
      boolean enabled = matched.enabled() == null || matched.enabled();
      return toSnapshot(
          resolvedUsername, matched.attributes(), enabled, email, fallbackDisplayName);
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.error(
          "Failed to search Cognito user by email={} during admin bootstrap: {}",
          email,
          ex.getMessage());
      return Optional.empty();
    }
  }

  private CognitoUserSnapshot createCognitoAdminUser(
      String email, String password, String displayName) {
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

      List<AttributeType> attributes = created.user() == null ? null : created.user().attributes();
      String resolvedUsername =
          created.user() != null
                  && created.user().username() != null
                  && !created.user().username().isBlank()
              ? created.user().username()
              : email;
      Optional<CognitoUserSnapshot> snapshot =
          toSnapshot(resolvedUsername, attributes, true, email, displayName);
      if (snapshot.isEmpty()) {
        AdminGetUserResponse fetched =
            cognito.adminGetUser(
                AdminGetUserRequest.builder()
                    .userPoolId(cognitoProperties.userPoolId())
                    .username(resolvedUsername)
                    .build());
        snapshot = toSnapshot(resolvedUsername, fetched.userAttributes(), true, email, displayName);
      }
      LOG.info("Created bootstrap admin user in Cognito for email={}", email);
      return snapshot.orElse(null);
    } catch (UsernameExistsException alreadyExists) {
      LOG.info(
          "Cognito admin user already exists on create for email={}; syncing existing user", email);
      return findCognitoUserByEmailFilter(email, displayName).orElse(null);
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.error(
          "Failed to create bootstrap admin user in Cognito for email={}: {}",
          email,
          ex.getMessage());
      return null;
    }
  }

  private Optional<CognitoUserSnapshot> toSnapshot(
      String username,
      List<AttributeType> attributes,
      boolean enabled,
      String fallbackEmail,
      String fallbackDisplayName) {
    String sub = extractAttribute(attributes, "sub");
    if (sub == null || sub.isBlank()) {
      LOG.warn("Cognito admin user found for email={} without sub attribute", fallbackEmail);
      return Optional.empty();
    }
    String rawEmail = extractAttribute(attributes, "email");
    String resolvedEmail =
        rawEmail != null && !rawEmail.isBlank()
            ? rawEmail.trim().toLowerCase(Locale.ROOT)
            : fallbackEmail;
    String rawName = extractAttribute(attributes, "name");
    if (rawName == null || rawName.isBlank()) {
      rawName = extractAttribute(attributes, "preferred_username");
    }
    String resolvedDisplayName =
        rawName != null && !rawName.isBlank() ? rawName.trim() : fallbackDisplayName;
    return Optional.of(
        new CognitoUserSnapshot(username, sub, resolvedEmail, resolvedDisplayName, enabled));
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
