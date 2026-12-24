package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.domain.User;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.enums.AccountRole;
import com.lingolife.backend.auth.enums.AccountStatus;
import com.lingolife.backend.auth.enums.ApprovalStatus;
import com.lingolife.backend.auth.infrastructure.KeycloakClient;
import com.lingolife.backend.auth.infrastructure.persistence.AccountPersistence;
import com.lingolife.backend.auth.service.AdminBootstrapService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import jakarta.validation.Validator;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminBootstrapServiceImpl implements AdminBootstrapService {
  private static final String ADMIN_ROLE = AccountRole.ADMIN.name();
  private final AccountPersistence accounts;
  private final PasswordEncoder passwords;
  private final Validator validator;
  private final KeycloakClient keycloak;
  private final String bootstrapSubject;

  public AdminBootstrapServiceImpl(
      AccountPersistence accounts,
      PasswordEncoder passwords,
      Validator validator,
      ObjectProvider<KeycloakClient> keycloak,
      @Value("${KEYCLOAK_BOOTSTRAP_SUBJECT:}") String bootstrapSubject) {
    this.accounts = accounts;
    this.passwords = passwords;
    this.validator = validator;
    this.keycloak = keycloak.getIfAvailable();
    this.bootstrapSubject = bootstrapSubject;
  }

  @Transactional
  @Override
  public boolean createIfMissing(RegisterRequest credentials) {
    // Serialize startup instances using the ADMIN role row seeded by db/schema-extras.sql.
    if (!accounts.lockRole(ADMIN_ROLE)) {
      throw new AppException(ErrorCode.BOOTSTRAP_ROLE_MISSING);
    }
    if (keycloak != null) {
      return bootstrapKeycloak(credentials);
    }
    // Pending applicants must not prevent provisioning. Never reset an approved admin.
    if (accounts.hasApprovedUsersWithRole(ADMIN_ROLE)) {
      return false;
    }
    if (credentials == null || !validator.validate(credentials).isEmpty()) {
      throw new AppException(ErrorCode.BOOTSTRAP_CONFIGURATION_INVALID);
    }
    String email = credentials.email().strip().toLowerCase(Locale.ROOT);
    if (accounts.findByIdentifier(email).isPresent()
        || accounts.findByIdentifier(credentials.username()).isPresent()) {
      throw conflict();
    }
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    User admin =
        new User(
            null,
            email,
            credentials.username(),
            passwords.encode(credentials.password()),
            credentials.displayName().strip(),
            AccountStatus.ACTIVE.name(),
            ApprovalStatus.APPROVED.name(),
            false,
            now,
            null,
            null);
    try {
      admin = accounts.insert(admin, now);
    } catch (DuplicateKeyException duplicate) {
      throw conflict();
    }
    if (!accounts.assignRole(admin.id(), ADMIN_ROLE)) {
      throw new AppException(ErrorCode.BOOTSTRAP_ROLE_ASSIGNMENT_FAILED);
    }
    return true;
  }

  private boolean bootstrapKeycloak(RegisterRequest credentials) {
    if (accounts.hasLinkedApprovedAdmin(keycloak.issuer())) {
      return false;
    }
    if (credentials == null || !validator.validate(credentials).isEmpty()) {
      throw new AppException(ErrorCode.BOOTSTRAP_KEYCLOAK_CONFIGURATION_INVALID);
    }
    var previous = accounts.findByIdentifier(credentials.username());
    if (previous.isPresent()) {
      User user = previous.orElseThrow();
      boolean expectedLegacyAdmin =
          user.identitySubject() == null
              && ApprovalStatus.APPROVED.name().equals(user.approvalStatus())
              && accounts.roles(user.id()).contains(ADMIN_ROLE)
              && user.email().equalsIgnoreCase(credentials.email())
              && user.passwordHash() != null
              && passwords.matches(credentials.password(), user.passwordHash());
      if (!expectedLegacyAdmin) {
        throw conflict();
      }
    } else if (accounts.hasApprovedUsersWithRole(ADMIN_ROLE)
        || accounts.identityFieldsExist(credentials.email(), credentials.username())) {
      throw new AppException(ErrorCode.BOOTSTRAP_MIGRATION_REQUIRED);
    }
    String subject;
    if (bootstrapSubject.isBlank()) {
      subject = keycloak.createUser(credentials);
      keycloak.cleanupCreatedUserOnRollback(subject);
    } else {
      var identity = keycloak.user(bootstrapSubject);
      if (!identity.path("username").asText().equalsIgnoreCase(credentials.username())
          || !identity.path("email").asText().equalsIgnoreCase(credentials.email())) {
        throw new AppException(ErrorCode.BOOTSTRAP_IDENTITY_MISMATCH);
      }
      subject = bootstrapSubject;
    }
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    Long id;
    boolean enabled;
    if (previous.isPresent()) {
      User user = previous.orElseThrow();
      id = user.id();
      accounts.linkIdentity(id, keycloak.issuer(), subject, now);
      enabled = user.canAuthenticate();
    } else {
      id = null;
      id =
          accounts
              .insert(
                  new User(
                      id,
                      credentials.email().strip().toLowerCase(Locale.ROOT),
                      credentials.username(),
                      null,
                      credentials.displayName().strip(),
                      AccountStatus.ACTIVE.name(),
                      ApprovalStatus.APPROVED.name(),
                      false,
                      now,
                      keycloak.issuer(),
                      subject),
                  now)
              .id();
      if (!accounts.assignRole(id, ADMIN_ROLE)) {
        throw new AppException(ErrorCode.BOOTSTRAP_ROLE_MISSING);
      }
      enabled = true;
    }
    keycloak.setEnabled(subject, enabled);
    return true;
  }

  private AppException conflict() {
    return new AppException(ErrorCode.BOOTSTRAP_ACCOUNT_CONFLICT);
  }
}
