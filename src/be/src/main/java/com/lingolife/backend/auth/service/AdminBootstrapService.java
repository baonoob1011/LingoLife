package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.entity.User;
import com.lingolife.backend.auth.repository.AccountRepository;
import jakarta.validation.Validator;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
import java.util.UUID;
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

  public AdminBootstrapService(
      AccountRepository accounts, PasswordEncoder passwords, Validator validator) {
    this.accounts = accounts;
    this.passwords = passwords;
    this.validator = validator;
  }

  @Transactional
  public boolean createIfMissing(RegisterRequest credentials) {
    // Serialize startup instances using the ADMIN role row created by Flyway.
    if (!accounts.lockRole(ADMIN_ROLE)) {
      throw new IllegalStateException("ADMIN role is missing; apply the Flyway migrations first");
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
            UUID.randomUUID(),
            email,
            credentials.username(),
            passwords.encode(credentials.password()),
            credentials.displayName().strip(),
            "ACTIVE",
            "APPROVED",
            false,
            now);
    try {
      accounts.insert(admin, now);
    } catch (DuplicateKeyException duplicate) {
      throw conflict();
    }
    if (accounts.assignRole(admin.id(), ADMIN_ROLE) != 1) {
      throw new IllegalStateException("Could not assign the bootstrap ADMIN role");
    }
    return true;
  }

  private IllegalStateException conflict() {
    return new IllegalStateException(
        "Bootstrap admin email or username is already in use; choose unused credentials. Existing users are never promoted automatically");
  }
}
