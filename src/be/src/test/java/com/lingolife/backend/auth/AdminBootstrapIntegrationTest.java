package com.lingolife.backend.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.infrastructure.persistence.AccountPersistence;
import com.lingolife.backend.auth.service.AccountService;
import com.lingolife.backend.auth.service.AdminBootstrapService;
import com.lingolife.backend.auth.service.AuthService;
import com.lingolife.backend.common.exception.AppException;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

@SpringBootTest
@AutoConfigureMockMvc
class AdminBootstrapIntegrationTest {
  @Autowired AdminBootstrapService bootstrap;
  @Autowired AccountPersistence accounts;
  @Autowired AccountService registration;
  @Autowired AuthService auth;
  @Autowired JdbcTemplate database;
  @Autowired PasswordEncoder passwords;
  private RegisterRequest credentials;

  @BeforeEach
  void prepare() {
    String username = "bootstrap_" + UUID.randomUUID().toString().replace("-", "");
    credentials =
        new RegisterRequest(
            username + "@example.com",
            username,
            "Bootstrap-test-password-123",
            "System Administrator",
            "ADMIN");
    assertFalse(
        accounts.hasUsersWithRole("ADMIN"),
        "Use a dedicated test database without an existing admin");
  }

  @AfterEach
  void cleanup() {
    database.update(
        "DELETE FROM users WHERE username = ? OR username = ?",
        credentials.username(),
        credentials.username() + "_pending");
  }

  @Test
  void createsAnActiveAdminWithHashedPasswordAndCanLogin() {
    assertTrue(bootstrap.createIfMissing(credentials));
    var user = accounts.findByIdentifier(credentials.username()).orElseThrow();
    assertEquals("ACTIVE", user.status());
    assertEquals("APPROVED", user.approvalStatus());
    assertEquals(List.of("ADMIN"), accounts.roles(user.id()));
    assertNotEquals(credentials.password(), user.passwordHash());
    assertTrue(passwords.matches(credentials.password(), user.passwordHash()));
    assertFalse(user.emailVerified());
    assertEquals(
        "Bearer",
        auth.login(new LoginRequest(credentials.email(), credentials.password()))
            .token()
            .tokenType());
  }

  @Test
  void restartSkipsExistingAdminWithoutChangingPasswordOrRequiringCredentials() {
    bootstrap.createIfMissing(credentials);
    var before = accounts.findByIdentifier(credentials.username()).orElseThrow();
    var replacement =
        new RegisterRequest(
            credentials.email(),
            credentials.username(),
            "Replacement-password-123",
            "Replacement",
            "ADMIN");
    assertFalse(bootstrap.createIfMissing(replacement));
    assertFalse(bootstrap.createIfMissing(null));
    assertFalse(
        bootstrap.createIfMissing(
            new RegisterRequest("different@example.com", "different_admin", "", "", "ADMIN")));
    var after = accounts.findByIdentifier(credentials.username()).orElseThrow();
    assertEquals(before.id(), after.id());
    assertEquals(before.passwordHash(), after.passwordHash());
    assertEquals(before.displayName(), after.displayName());
    assertEquals(1, adminCount());
  }

  @Test
  void lockedOrInactiveAdminStillPreventsNewAdminCreation() {
    bootstrap.createIfMissing(credentials);
    for (String status : List.of("LOCKED", "INACTIVE")) {
      database.update(
          "UPDATE users SET status = ? WHERE username = ?", status, credentials.username());
      assertFalse(bootstrap.createIfMissing(null));
      assertEquals(
          status, accounts.findByIdentifier(credentials.username()).orElseThrow().status());
    }
    assertEquals(1, adminCount());
  }

  @Test
  void refusesToPromoteAnExistingUserForEitherEmailOrUsernameCollision() {
    var regular =
        registration.register(
            new RegisterRequest(
                credentials.email(),
                credentials.username(),
                credentials.password(),
                credentials.displayName(),
                "USER"));
    var emailCollision =
        new RegisterRequest(
            credentials.email().toUpperCase(java.util.Locale.ROOT),
            "other_admin",
            credentials.password(),
            "Admin",
            "ADMIN");
    var usernameCollision =
        new RegisterRequest(
            "other@example.com",
            credentials.username().toUpperCase(java.util.Locale.ROOT),
            credentials.password(),
            "Admin",
            "ADMIN");
    assertThrows(AppException.class, () -> bootstrap.createIfMissing(emailCollision));
    assertThrows(AppException.class, () -> bootstrap.createIfMissing(usernameCollision));
    assertEquals(List.of("USER"), accounts.roles(regular.id()));
    assertEquals(0, adminCount());
  }

  @Test
  void invalidConfigurationFailsWithoutCreatingAnAccountOrExposingPassword() {
    assertThrows(AppException.class, () -> bootstrap.createIfMissing(null));
    for (RegisterRequest invalid :
        List.of(
            new RegisterRequest(
                "invalid", credentials.username(), credentials.password(), "Admin", "ADMIN"),
            new RegisterRequest(
                credentials.email(), "bad@name", credentials.password(), "Admin", "ADMIN"),
            new RegisterRequest(
                credentials.email(), credentials.username(), "short", "Admin", "ADMIN"),
            new RegisterRequest(
                credentials.email(), credentials.username(), "é".repeat(37), "Admin", "ADMIN"),
            new RegisterRequest(
                credentials.email(),
                credentials.username(),
                credentials.password(),
                " ",
                "ADMIN"))) {
      var failure = assertThrows(AppException.class, () -> bootstrap.createIfMissing(invalid));
      assertFalse(failure.getMessage().contains(invalid.password()));
    }
    assertTrue(accounts.findByIdentifier(credentials.username()).isEmpty());
    assertEquals(0, adminCount());
  }

  @Test
  void concurrentStartsCreateExactlyOneAdministrator() throws Exception {
    var ready = new CountDownLatch(2);
    var start = new CountDownLatch(1);
    try (var executor = Executors.newFixedThreadPool(2)) {
      Callable<Boolean> create =
          () -> {
            ready.countDown();
            if (!start.await(10, TimeUnit.SECONDS)) {
              throw new IllegalStateException("Startup timed out");
            }
            return bootstrap.createIfMissing(credentials);
          };
      var first = executor.submit(create);
      var second = executor.submit(create);
      assertTrue(ready.await(10, TimeUnit.SECONDS));
      start.countDown();
      int created =
          (first.get(15, TimeUnit.SECONDS) ? 1 : 0) + (second.get(15, TimeUnit.SECONDS) ? 1 : 0);
      assertEquals(1, created);
    }
    assertEquals(1, adminCount());
  }

  @Test
  void pendingAdminApplicantDoesNotPreventInitialApprovedAdminCreation() {
    String pendingUsername = credentials.username() + "_pending";
    registration.register(
        new RegisterRequest(
            pendingUsername + "@example.com",
            pendingUsername,
            credentials.password(),
            "Pending Administrator",
            "ADMIN"));
    assertTrue(bootstrap.createIfMissing(credentials));
    assertEquals(
        "APPROVED",
        accounts.findByIdentifier(credentials.username()).orElseThrow().approvalStatus());
    assertEquals(
        "PENDING", accounts.findByIdentifier(pendingUsername).orElseThrow().approvalStatus());
    assertFalse(bootstrap.createIfMissing(null));
    assertEquals(2, adminCount());
  }

  private int adminCount() {
    return database.queryForObject(
        "SELECT count(*) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE r.name = 'ADMIN'",
        Integer.class);
  }
}
