package com.lingolife.backend.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.exception.AuthException;
import com.lingolife.backend.auth.service.AccountService;
import com.lingolife.backend.auth.service.AuthService;
import jakarta.servlet.http.Cookie;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
class ProfileIntegrationTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate database;
  @Autowired AccountService accounts;
  @Autowired AuthService auth;
  private final List<UUID> fixtures = new ArrayList<>();
  private static final String PASSWORD = "Profile-test-password-123";
  private String username;
  private UUID userId;
  private String access;
  private Cookie csrf;
  private String csrfToken;

  @BeforeEach
  void prepare() throws Exception {
    username = "profile_" + UUID.randomUUID().toString().replace("-", "");
    userId = create(username);
    access = login(username);
    MvcResult result = mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andReturn();
    csrf = result.getResponse().getCookie("XSRF-TOKEN");
    csrfToken = body(result).path("token").asText();
  }

  @AfterEach
  void cleanup() {
    for (UUID id : fixtures) {
      database.update("DELETE FROM users WHERE id = ?", id);
    }
  }

  @Test
  void unchangedValuesSucceedWithoutChangingVersionOrUpdateTimestamp() throws Exception {
    OffsetDateTime before =
        database.queryForObject(
            "SELECT updated_at FROM users WHERE id = ?", OffsetDateTime.class, userId);
    for (String displayName : List.of("Test User", "  Test User  ")) {
      mvc.perform(update(access, Map.of("username", username, "displayName", displayName)))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.id").value(userId.toString()))
          .andExpect(jsonPath("$.username").value(username))
          .andExpect(jsonPath("$.displayName").value("Test User"));
    }
    assertEquals(0L, version(userId));
    assertEquals(
        before,
        database.queryForObject(
            "SELECT updated_at FROM users WHERE id = ?", OffsetDateTime.class, userId));
  }

  @Test
  void displayNameCanChangeWhileUsernameRemainsUnchanged() throws Exception {
    mvc.perform(update(access, Map.of("username", username, "displayName", "  New Display Name  ")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.displayName").value("New Display Name"))
        .andExpect(jsonPath("$.username").value(username));
    assertEquals(1L, version(userId));
  }

  @Test
  void newUsernameAndDisplayNameAreSavedAndExistingJwtStillIdentifiesTheUser() throws Exception {
    String newUsername = username + "_new";
    MvcResult result =
        mvc.perform(update(access, Map.of("username", newUsername, "displayName", "New Name")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(username + "@example.com"))
            .andExpect(jsonPath("$.roles[0]").value("USER"))
            .andExpect(jsonPath("$.approvalStatus").value("NOT_REQUIRED"))
            .andExpect(jsonPath("$.passwordHash").doesNotExist())
            .andReturn();
    assertTrue(result.getResponse().getHeader("Cache-Control").contains("no-store"));
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + access))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.username").value(newUsername));
    assertThrows(AuthException.class, () -> login(username));
    assertFalse(login(newUsername).isBlank());
    assertFalse(login(username + "@example.com").isBlank());
    assertEquals(1L, version(userId));
  }

  @Test
  void changingOnlyUsernameCaseDoesNotConflictWithYourOwnAccount() throws Exception {
    String uppercase = username.toUpperCase(Locale.ROOT);
    mvc.perform(update(access, Map.of("username", uppercase, "displayName", "Test User")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.username").value(uppercase));
    mvc.perform(update(access, Map.of("username", uppercase, "displayName", "Test User")))
        .andExpect(status().isOk());
    assertEquals(1L, version(userId));
  }

  @Test
  void anotherUsersUsernameConflictsIgnoringCaseAndRollsBackAllProfileChanges() throws Exception {
    String otherUsername = username + "_other";
    UUID other = create(otherUsername);
    mvc.perform(
            update(
                access,
                Map.of(
                    "username",
                    otherUsername.toUpperCase(Locale.ROOT),
                    "displayName",
                    "Should Not Save")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("USERNAME_EXISTS"));
    assertEquals(
        username,
        database.queryForObject("SELECT username FROM users WHERE id = ?", String.class, userId));
    assertEquals(
        "Test User",
        database.queryForObject(
            "SELECT display_name FROM users WHERE id = ?", String.class, userId));
    assertEquals(
        otherUsername,
        database.queryForObject("SELECT username FROM users WHERE id = ?", String.class, other));
    assertEquals(0L, version(userId));
    mvc.perform(update(access, Map.of("username", username, "displayName", "Test User")))
        .andExpect(status().isOk());
  }

  @Test
  void duplicateDisplayNamesAreAllowed() throws Exception {
    create(username + "_other");
    mvc.perform(update(access, Map.of("username", username + "_new", "displayName", "Test User")))
        .andExpect(status().isOk());
    assertEquals(
        2,
        database.queryForObject(
            "SELECT count(*) FROM users WHERE id IN (?, ?) AND display_name = 'Test User'",
            Integer.class,
            fixtures.get(0),
            fixtures.get(1)));
  }

  @Test
  void invalidOrMissingFieldsDoNotChangeTheAccount() throws Exception {
    for (Map<String, String> invalid :
        List.of(
            Map.of("username", "", "displayName", "Name"),
            Map.of("username", "ab", "displayName", "Name"),
            Map.of("username", "bad@name", "displayName", "Name"),
            Map.of("username", "x".repeat(65), "displayName", "Name"),
            Map.of("username", username, "displayName", " "),
            Map.of("username", username, "displayName", "x".repeat(121)),
            Map.of("username", username),
            Map.of("displayName", "Name"),
            Map.<String, String>of())) {
      mvc.perform(update(access, invalid)).andExpect(status().isBadRequest());
    }
    var explicitNull = new HashMap<String, Object>();
    explicitNull.put("username", null);
    explicitNull.put("displayName", "Name");
    mvc.perform(update(access, explicitNull)).andExpect(status().isBadRequest());
    assertEquals(0L, version(userId));
  }

  @Test
  void authenticationCsrfAndCurrentAccountStateAreRequired() throws Exception {
    String payload = json.writeValueAsString(Map.of("username", username, "displayName", "Name"));
    mvc.perform(
            patch("/api/auth/me")
                .cookie(csrf)
                .header("X-XSRF-TOKEN", csrfToken)
                .contentType("application/json")
                .content(payload))
        .andExpect(status().isUnauthorized());
    mvc.perform(
            patch("/api/auth/me")
                .header("Authorization", "Bearer " + access)
                .contentType("application/json")
                .content(payload))
        .andExpect(status().isForbidden());
    mvc.perform(
            patch("/api/auth/me")
                .header("Authorization", "Bearer " + access)
                .cookie(csrf)
                .header("X-XSRF-TOKEN", "wrong")
                .contentType("application/json")
                .content(payload))
        .andExpect(status().isForbidden());
    database.update("UPDATE users SET status = 'LOCKED' WHERE id = ?", userId);
    mvc.perform(update(access, Map.of("username", username, "displayName", "Name")))
        .andExpect(status().isUnauthorized());
    database.update(
        "UPDATE users SET status = 'ACTIVE', approval_status = 'PENDING' WHERE id = ?", userId);
    mvc.perform(update(access, Map.of("username", username, "displayName", "Name")))
        .andExpect(status().isUnauthorized());
    assertEquals(0L, version(userId));
  }

  @Test
  void identityAndProtectedFieldsCannotBeChangedByRequestBody() throws Exception {
    UUID other = create(username + "_other");
    mvc.perform(
            update(
                access,
                Map.of(
                    "username",
                    username,
                    "displayName",
                    "Updated",
                    "id",
                    other.toString(),
                    "email",
                    "changed@example.com",
                    "role",
                    "ADMIN",
                    "status",
                    "LOCKED",
                    "approvalStatus",
                    "APPROVED")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(userId.toString()))
        .andExpect(jsonPath("$.email").value(username + "@example.com"))
        .andExpect(jsonPath("$.roles[0]").value("USER"))
        .andExpect(jsonPath("$.status").value("ACTIVE"))
        .andExpect(jsonPath("$.approvalStatus").value("NOT_REQUIRED"));
    assertEquals(
        "Test User",
        database.queryForObject(
            "SELECT display_name FROM users WHERE id = ?", String.class, other));
  }

  @Test
  void concurrentClaimsOfOneNewUsernameHaveOneWinnerAndOneConflict() throws Exception {
    String otherUsername = username + "_other";
    UUID other = create(otherUsername);
    String otherAccess = login(otherUsername);
    String desired = username + "_shared";
    var payload = Map.of("username", desired, "displayName", "Winner");
    var ready = new CountDownLatch(2);
    var start = new CountDownLatch(1);
    try (var executor = Executors.newFixedThreadPool(2)) {
      var first =
          executor.submit(
              () -> {
                ready.countDown();
                if (!start.await(10, TimeUnit.SECONDS)) {
                  throw new IllegalStateException("Profile update timed out");
                }
                return mvc.perform(update(access, payload)).andReturn().getResponse().getStatus();
              });
      var second =
          executor.submit(
              () -> {
                ready.countDown();
                if (!start.await(10, TimeUnit.SECONDS)) {
                  throw new IllegalStateException("Profile update timed out");
                }
                return mvc.perform(update(otherAccess, payload))
                    .andReturn()
                    .getResponse()
                    .getStatus();
              });
      assertTrue(ready.await(10, TimeUnit.SECONDS));
      start.countDown();
      List<Integer> statuses =
          List.of(first.get(15, TimeUnit.SECONDS), second.get(15, TimeUnit.SECONDS));
      assertTrue(statuses.contains(200));
      assertTrue(statuses.contains(409));
    }
    assertEquals(
        1,
        database.queryForObject(
            "SELECT count(*) FROM users WHERE lower(username) = lower(?)", Integer.class, desired));
    assertEquals(
        1,
        database.queryForObject(
            "SELECT count(*) FROM users WHERE id IN (?, ?) AND display_name = 'Test User'",
            Integer.class,
            userId,
            other));
  }

  @Test
  void swaggerDeclaresBothBearerAndCsrfForProfileUpdates() throws Exception {
    JsonNode spec = body(mvc.perform(get("/v3/api-docs")).andExpect(status().isOk()).andReturn());
    JsonNode required = spec.path("paths").path("/api/auth/me").path("patch").path("security");
    assertEquals(1, required.size());
    assertTrue(required.get(0).has("bearerAuth"));
    assertTrue(required.get(0).has("csrfToken"));
    JsonNode properties =
        spec.path("components").path("schemas").path("UpdateProfileRequest").path("properties");
    assertEquals(2, properties.size());
    assertTrue(properties.has("username"));
    assertTrue(properties.has("displayName"));
  }

  private UUID create(String name) {
    UUID id =
        accounts
            .register(
                new RegisterRequest(name + "@example.com", name, PASSWORD, "Test User", "USER"))
            .id();
    fixtures.add(id);
    return id;
  }

  private String login(String identifier) {
    return auth.login(new LoginRequest(identifier, PASSWORD)).token().accessToken();
  }

  private long version(UUID id) {
    return database.queryForObject("SELECT version FROM users WHERE id = ?", Long.class, id);
  }

  private MockHttpServletRequestBuilder update(String token, Object payload) throws Exception {
    return patch("/api/auth/me")
        .header("Authorization", "Bearer " + token)
        .cookie(csrf)
        .header("X-XSRF-TOKEN", csrfToken)
        .contentType("application/json")
        .content(json.writeValueAsString(payload));
  }

  private JsonNode body(MvcResult result) throws Exception {
    return json.readTree(result.getResponse().getContentAsString());
  }
}
