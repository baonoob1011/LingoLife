package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.domain.User;
import com.lingolife.backend.auth.dto.AccountPrincipal;
import com.lingolife.backend.auth.dto.IdentityProfile;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.dto.request.UpdateProfileRequest;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import com.lingolife.backend.auth.enums.AccountStatus;
import com.lingolife.backend.auth.enums.ApprovalStatus;
import com.lingolife.backend.auth.infrastructure.KeycloakClient;
import com.lingolife.backend.auth.infrastructure.persistence.AccountPersistence;
import com.lingolife.backend.auth.mapper.AccountMapper;
import com.lingolife.backend.auth.service.AccountService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import jakarta.validation.Validator;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountServiceImpl implements AccountService {
  private final AccountPersistence repository;
  private final PasswordEncoder passwords;
  private final AccountMapper mapper;
  private final KeycloakClient keycloak;
  private final Validator validator;

  public AccountServiceImpl(
      AccountPersistence repository,
      PasswordEncoder passwords,
      AccountMapper mapper,
      ObjectProvider<KeycloakClient> keycloak,
      Validator validator) {
    this.repository = repository;
    this.passwords = passwords;
    this.mapper = mapper;
    this.keycloak = keycloak.getIfAvailable();
    this.validator = validator;
  }

  @Transactional
  @Override
  public AccountResponse register(RegisterRequest request) {
    if (keycloak != null) {
      return registerKeycloak(request);
    }
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    User user =
        new User(
            null,
            request.email().strip().toLowerCase(Locale.ROOT),
            request.username(),
            passwords.encode(request.password()),
            request.displayName().strip(),
            AccountStatus.ACTIVE.name(),
            ApprovalStatus.initialFor(request.role()).name(),
            false,
            now,
            null,
            null);
    user = repository.insert(user, now);
    if (!repository.assignRole(user.id(), request.role())) {
      throw new AppException(ErrorCode.REGISTRATION_ROLE_MISSING);
    }
    return mapper.toResponse(user, repository.roles(user.id()));
  }

  @Transactional(readOnly = true)
  @Override
  public AccountResponse account(Long id) {
    requireRegistered(id);
    User user =
        repository
            .findById(id)
            .filter(User::canAuthenticate)
            .orElseThrow(AppException::unauthorized);
    return mapper.toResponse(user, repository.roles(id));
  }

  @Transactional
  @Override
  public AccountResponse updateProfile(Long id, UpdateProfileRequest request) {
    requireRegistered(id);
    User current =
        repository
            .findByIdForUpdate(id)
            .filter(User::canAuthenticate)
            .orElseThrow(AppException::unauthorized);
    String username = request.username();
    String displayName = request.displayName().strip();
    if (current.username().equals(username) && current.displayName().equals(displayName)) {
      return mapper.toResponse(current, repository.roles(id));
    }
    if (repository.usernameExistsForOtherUser(username, id)) {
      throw usernameConflict();
    }
    User updated;
    try {
      updated =
          repository.updateProfile(id, username, displayName, OffsetDateTime.now(ZoneOffset.UTC));
      if (keycloak != null
          && current.identitySubject() != null
          && !current.username().equals(username)) {
        keycloak.rename(current.identitySubject(), username);
        keycloak.restoreUsernameOnRollback(current.identitySubject(), current.username());
      }
    } catch (AppException external) {
      if (external.getStatus() == HttpStatus.CONFLICT) {
        throw usernameConflict();
      }
      throw external;
    } catch (DuplicateKeyException duplicate) {
      // A concurrent registration/profile update can win after the precheck; the unique index is
      // final.
      throw usernameConflict();
    }
    return mapper.toResponse(updated, repository.roles(id));
  }

  private AccountResponse registerKeycloak(RegisterRequest request) {
    if (repository.identityFieldsExist(request.email().strip(), request.username())) {
      throw accountConflict();
    }
    String subject = keycloak.createUser(request);
    keycloak.cleanupCreatedUserOnRollback(subject);
    User user =
        insertIdentity(
            new IdentityProfile(request.email(), request.username(), request.displayName()),
            subject,
            request.role(),
            false);
    // Approval is enforced locally; all applicants must be able to verify their email.
    keycloak.setEnabled(subject, true);
    keycloak.sendVerificationEmail(subject);
    return mapper.toResponse(user, repository.roles(user.id()));
  }

  @Transactional
  @Override
  public AccountResponse enroll(AccountPrincipal principal, String role) {
    if (keycloak == null || !keycloak.issuer().equals(principal.issuer())) {
      throw AppException.unauthorized();
    }
    var existing = repository.findByIdentity(principal.issuer(), principal.subject());
    if (existing.isPresent()) {
      User user = existing.orElseThrow();
      return mapper.toResponse(user, repository.roles(user.id()));
    }
    var identity = keycloak.user(principal.subject());
    if (!identity.path("enabled").asBoolean()) {
      throw AppException.unauthorized();
    }
    String displayName =
        (identity.path("firstName").asText("") + " " + identity.path("lastName").asText(""))
            .strip();
    if (displayName.isBlank()) {
      displayName = identity.path("username").asText();
    }
    var profile =
        new IdentityProfile(
            identity.path("email").asText(), identity.path("username").asText(), displayName);
    if (!validator.validate(profile).isEmpty()) {
      throw new AppException(ErrorCode.IDENTITY_PROFILE_INVALID);
    }
    if (repository.identityFieldsExist(profile.email(), profile.username())) {
      throw accountConflict();
    }
    User user =
        insertIdentity(
            profile, principal.subject(), role, identity.path("emailVerified").asBoolean());
    // Existing identities may authenticate at Keycloak, but PENDING remains blocked in LingoLife.
    return mapper.toResponse(user, repository.roles(user.id()));
  }

  private User insertIdentity(
      IdentityProfile profile, String subject, String role, boolean verified) {
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    User user =
        new User(
            null,
            profile.email().strip().toLowerCase(Locale.ROOT),
            profile.username(),
            null,
            profile.displayName().strip(),
            AccountStatus.ACTIVE.name(),
            ApprovalStatus.initialFor(role).name(),
            verified,
            now,
            keycloak.issuer(),
            subject);
    user = repository.insert(user, now);
    if (!repository.assignRole(user.id(), role)) {
      throw new AppException(ErrorCode.REGISTRATION_ROLE_MISSING);
    }
    return user;
  }

  @Transactional
  @Override
  public AccountPrincipal keycloakPrincipal(String issuer, String subject, String sessionId) {
    var user = repository.findByIdentity(issuer, subject);
    if (user.isPresent()) {
      User current = user.orElseThrow();
      var identity = keycloak.user(subject);
      if (!identity.path("enabled").asBoolean()) {
        throw AppException.unauthorized();
      }
      // Read current provider state instead of trusting potentially stale JWT email claims.
      boolean verified =
          identity.path("emailVerified").asBoolean()
              && current.email().equalsIgnoreCase(identity.path("email").asText());
      repository.syncEmailVerification(current.id(), verified, OffsetDateTime.now(ZoneOffset.UTC));
    }
    return new AccountPrincipal(user.map(User::id).orElse(null), issuer, subject, sessionId);
  }

  private void requireRegistered(Long id) {
    if (id == null) {
      throw new AppException(ErrorCode.ACCOUNT_NOT_REGISTERED);
    }
  }

  private AppException accountConflict() {
    return new AppException(ErrorCode.ACCOUNT_IDENTITY_EXISTS);
  }

  private AppException usernameConflict() {
    return new AppException(ErrorCode.USERNAME_EXISTS);
  }

  @Transactional(readOnly = true)
  @Override
  public List<String> sessionRoles(Long sessionId, Long userId) {
    if (!repository.isSessionActive(sessionId, userId)) {
      throw AppException.unauthorized();
    }
    return repository.roles(userId);
  }
}
