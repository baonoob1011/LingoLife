package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.AccountPrincipal;
import com.lingolife.backend.auth.dto.IdentityProfile;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.dto.request.UpdateProfileRequest;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import com.lingolife.backend.auth.entity.User;
import com.lingolife.backend.auth.exception.AuthException;
import com.lingolife.backend.auth.infrastructure.KeycloakClient;
import com.lingolife.backend.auth.mapper.AccountMapper;
import com.lingolife.backend.auth.repository.AccountRepository;
import jakarta.validation.Validator;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountService {
  private final AccountRepository repository;
  private final PasswordEncoder passwords;
  private final AccountMapper mapper;
  private final KeycloakClient keycloak;
  private final Validator validator;

  public AccountService(
      AccountRepository repository,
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
  public AccountResponse register(RegisterRequest request) {
    if (keycloak != null) {
      return registerKeycloak(request);
    }
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    User user =
        new User(
            UUID.randomUUID(),
            request.email().strip().toLowerCase(Locale.ROOT),
            request.username(),
            passwords.encode(request.password()),
            request.displayName().strip(),
            "ACTIVE",
            "USER".equals(request.role()) ? "NOT_REQUIRED" : "PENDING",
            false,
            now,
            null,
            null);
    repository.insert(user, now);
    if (repository.assignRole(user.id(), request.role()) != 1) {
      throw new IllegalStateException("Registration role is missing");
    }
    return mapper.toResponse(user, repository.roles(user.id()));
  }

  @Transactional(readOnly = true)
  public AccountResponse account(UUID id) {
    requireRegistered(id);
    User user =
        repository
            .findById(id)
            .filter(User::canAuthenticate)
            .orElseThrow(AuthException::unauthorized);
    return mapper.toResponse(user, repository.roles(id));
  }

  @Transactional
  public AccountResponse updateProfile(UUID id, UpdateProfileRequest request) {
    requireRegistered(id);
    User current =
        repository
            .findByIdForUpdate(id)
            .filter(User::canAuthenticate)
            .orElseThrow(AuthException::unauthorized);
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
    } catch (AuthException external) {
      if (external.status() == HttpStatus.CONFLICT) {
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
  public AccountResponse enroll(AccountPrincipal principal, String role) {
    if (keycloak == null || !keycloak.issuer().equals(principal.issuer())) {
      throw AuthException.unauthorized();
    }
    var existing = repository.findByIdentity(principal.issuer(), principal.subject());
    if (existing.isPresent()) {
      User user = existing.orElseThrow();
      return mapper.toResponse(user, repository.roles(user.id()));
    }
    var identity = keycloak.user(principal.subject());
    if (!identity.path("enabled").asBoolean()) {
      throw AuthException.unauthorized();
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
      throw new AuthException(
          HttpStatus.BAD_REQUEST,
          "IDENTITY_PROFILE_INVALID",
          "Keycloak profile must contain a valid email, username and display name");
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
            UUID.randomUUID(),
            profile.email().strip().toLowerCase(Locale.ROOT),
            profile.username(),
            null,
            profile.displayName().strip(),
            "ACTIVE",
            "USER".equals(role) ? "NOT_REQUIRED" : "PENDING",
            verified,
            now,
            keycloak.issuer(),
            subject);
    repository.insert(user, now);
    if (repository.assignRole(user.id(), role) != 1) {
      throw new IllegalStateException("Registration role is missing");
    }
    return user;
  }

  @Transactional
  public AccountPrincipal keycloakPrincipal(String issuer, String subject, String sessionId) {
    var user = repository.findByIdentity(issuer, subject);
    if (user.isPresent()) {
      User current = user.orElseThrow();
      var identity = keycloak.user(subject);
      if (!identity.path("enabled").asBoolean()) {
        throw AuthException.unauthorized();
      }
      // Read current provider state instead of trusting potentially stale JWT email claims.
      boolean verified =
          identity.path("emailVerified").asBoolean()
              && current.email().equalsIgnoreCase(identity.path("email").asText());
      repository.syncEmailVerification(current.id(), verified, OffsetDateTime.now(ZoneOffset.UTC));
    }
    return new AccountPrincipal(user.map(User::id).orElse(null), issuer, subject, sessionId);
  }

  private void requireRegistered(UUID id) {
    if (id == null) {
      throw new AuthException(
          HttpStatus.FORBIDDEN,
          "ACCOUNT_NOT_REGISTERED",
          "Enroll your Keycloak identity with /api/auth/enroll first");
    }
  }

  private AuthException accountConflict() {
    return new AuthException(
        HttpStatus.CONFLICT,
        "ACCOUNT_EXISTS",
        "Email or username is already registered; identities are never linked by email alone");
  }

  private AuthException usernameConflict() {
    return new AuthException(HttpStatus.CONFLICT, "USERNAME_EXISTS", "Username is already in use");
  }

  @Transactional(readOnly = true)
  public List<String> sessionRoles(UUID sessionId, UUID userId) {
    if (!repository.isSessionActive(sessionId, userId)) {
      throw AuthException.unauthorized();
    }
    return repository.roles(userId);
  }
}
