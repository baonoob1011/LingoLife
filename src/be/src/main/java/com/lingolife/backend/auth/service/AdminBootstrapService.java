package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.domain.User;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.infrastructure.KeycloakClient;
import com.lingolife.backend.auth.repository.AccountRepository;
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
public class AdminBootstrapService {
  private static final String ADMIN_ROLE = "ADMIN";
  private final AccountRepository accounts;
  private final PasswordEncoder passwords;
  private final Validator validator;
  private final KeycloakClient keycloak;
  private final String bootstrapSubject;

  public AdminBootstrapService(
      AccountRepository accounts,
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
  public boolean createIfMissing(RegisterRequest credentials) {
    // Serialize startup instances using the ADMIN role row seeded by db/schema-extras.sql.
    if (!accounts.lockRole(ADMIN_ROLE)) {
      throw new IllegalStateException("ADMIN role is missing; check the startup schema seed");
    }
    if (keycloak != null) {
      return bootstrapKeycloak(credentials);
    }
    // Pending applicants must not prevent provisioning. Never reset an approved admin.
    if (accounts.hasApprovedUsersWithRole(ADMIN_ROLE)) {
      return false;
    }
    if (credentials == null || !validator.validate(credentials).isEmpty()) {
      throw new IllegalStateException(
          "Invalid bootstrap admin configuration; use the registration field and password requirements");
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
            "ACTIVE",
            "APPROVED",
            false,
            now,
            null,
            null);
    try {
      admin = accounts.insert(admin, now);
    } catch (DuplicateKeyException duplicate) {
      throw conflict();
    }
    if (accounts.assignRole(admin.id(), ADMIN_ROLE) != 1) {
      throw new IllegalStateException("Could not assign the bootstrap ADMIN role");
    }
    return true;
  }

  private boolean bootstrapKeycloak(RegisterRequest credentials) {
    if (accounts.hasLinkedApprovedAdmin(keycloak.issuer())) {
      return false;
    }
    if (credentials == null || !validator.validate(credentials).isEmpty()) {
      throw new IllegalStateException(
          "Valid bootstrap admin configuration is required for Keycloak provisioning");
    }
    var previous = accounts.findByIdentifier(credentials.username());
    if (previous.isPresent()) {
      User user = previous.orElseThrow();
      boolean expectedLegacyAdmin =
          user.identitySubject() == null
              && "APPROVED".equals(user.approvalStatus())
              && accounts.roles(user.id()).contains(ADMIN_ROLE)
              && user.email().equalsIgnoreCase(credentials.email())
              && user.passwordHash() != null
              && passwords.matches(credentials.password(), user.passwordHash());
      if (!expectedLegacyAdmin) {
        throw conflict();
      }
    } else if (accounts.hasApprovedUsersWithRole(ADMIN_ROLE)
        || accounts.identityFieldsExist(credentials.email(), credentials.username())) {
      throw new IllegalStateException(
          "Existing local administrator requires explicit migration with matching bootstrap credentials");
    }
    String subject;
    if (bootstrapSubject.isBlank()) {
      subject = keycloak.createUser(credentials);
      keycloak.cleanupCreatedUserOnRollback(subject);
    } else {
      var identity = keycloak.user(bootstrapSubject);
      if (!identity.path("username").asText().equalsIgnoreCase(credentials.username())
          || !identity.path("email").asText().equalsIgnoreCase(credentials.email())) {
        throw new IllegalStateException(
            "Explicit Keycloak bootstrap subject does not match configured administrator");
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
                      "ACTIVE",
                      "APPROVED",
                      false,
                      now,
                      keycloak.issuer(),
                      subject),
                  now)
              .id();
      if (accounts.assignRole(id, ADMIN_ROLE) != 1) {
        throw new IllegalStateException("ADMIN role is missing");
      }
      enabled = true;
    }
    keycloak.setEnabled(subject, enabled);
    return true;
  }

  private IllegalStateException conflict() {
    return new IllegalStateException(
        "Bootstrap admin email or username is already in use; choose unused credentials. Existing users are never promoted automatically");
  }
}
