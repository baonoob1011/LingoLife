package com.lingolife.backend.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.exception.AuthException;
import com.lingolife.backend.auth.service.AccountService;
import com.lingolife.backend.auth.service.AdminBootstrapService;
import com.lingolife.backend.auth.service.AdminUserService;
import com.lingolife.backend.auth.service.AuthService;
import jakarta.servlet.http.Cookie;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
class AdminUserIntegrationTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate database;
  @Autowired AccountService accounts;
  @Autowired AdminBootstrapService bootstrap;
  @Autowired AdminUserService administration;
  @Autowired AuthService auth;
  private final List<UUID> fixtures = new ArrayList<>();
  private static final String PASSWORD = "Admin-api-test-password-123";
  private String prefix;
  private UUID actor;
  private String access;
  private Cookie csrf;
  private String csrfToken;

  @BeforeEach
  void prepare() throws Exception {
    prefix = "admin_api_" + UUID.randomUUID().toString().replace("-", "");
    bootstrap.createIfMissing(request("root", "ADMIN"));
    actor =
        database.queryForObject(
            "SELECT id FROM users WHERE username = ?", UUID.class, prefix + "_root");
    fixtures.add(actor);
    access = login("root").token().accessToken();
    MvcResult result = mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andReturn();
    csrf = result.getResponse().getCookie("XSRF-TOKEN");
    csrfToken = body(result).path("token").asText();
    assertEquals("/api", csrf.getPath());
  }

  @AfterEach
  void cleanup() {
    for (UUID id : fixtures) {
      database.update("DELETE FROM users WHERE id = ?", id);
    }
  }

  @Test
  void listsAccountsWithPaginationFiltersStableSortingAndNoSecrets() throws Exception {
    UUID first = create("a", "USER");
    create("b", "USER");
    UUID moderator = create("c", "MODERATOR");
    create("d", "ADMIN");
    database.update(
        "INSERT INTO user_roles (user_id, role_id) SELECT ?, id FROM roles WHERE name = 'MODERATOR'",
        first);
    JsonNode page =
        body(
            mvc.perform(
                    read("/api/admin/users")
                        .param("search", prefix.toUpperCase(java.util.Locale.ROOT))
                        .param("role", "USER")
                        .param("status", "ACTIVE")
                        .param("approvalStatus", "NOT_REQUIRED")
                        .param("size", "1")
                        .param("sort", "username")
                        .param("direction", "asc"))
                .andExpect(status().isOk())
                .andReturn());
    assertEquals(2, page.path("totalElements").asInt());
    assertEquals(2, page.path("totalPages").asInt());
    assertEquals(0, page.path("page").asInt());
    assertEquals(first.toString(), page.path("content").get(0).path("id").asText());
    assertEquals(2, page.path("content").get(0).path("roles").size());
    assertFalse(page.toString().contains("passwordHash"));
    assertFalse(page.toString().contains("token_hash"));
    JsonNode next =
        body(
            mvc.perform(
                    read("/api/admin/users")
                        .param("search", prefix)
                        .param("role", "USER")
                        .param("size", "1")
                        .param("page", "1")
                        .param("sort", "username")
                        .param("direction", "asc"))
                .andExpect(status().isOk())
                .andReturn());
    assertNotEquals(page.path("content").get(0).path("id"), next.path("content").get(0).path("id"));
    mvc.perform(read("/api/admin/users").param("search", prefix).param("page", "999"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content").isEmpty());
    mvc.perform(read("/api/admin/users").param("search", "%"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(0));
    mvc.perform(read("/api/admin/users/" + moderator))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.approvalStatus").value("PENDING"))
        .andExpect(jsonPath("$.passwordHash").doesNotExist());
  }

  @Test
  void listExcludesCurrentAdminFromResultsAndTotalsForEachViewer() throws Exception {
    mvc.perform(read("/api/admin/users").param("search", prefix + "_root"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content").isEmpty())
        .andExpect(jsonPath("$.totalElements").value(0))
        .andExpect(jsonPath("$.totalPages").value(0));
    UUID other = create("other", "ADMIN");
    UUID user = create("user", "USER");
    approve(other);
    for (int page = 0; page < 2; page++) {
      mvc.perform(
              read("/api/admin/users")
                  .param("search", prefix)
                  .param("page", Integer.toString(page))
                  .param("size", "1")
                  .param("sort", "username")
                  .param("direction", "asc"))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.totalElements").value(2))
          .andExpect(jsonPath("$.totalPages").value(2))
          .andExpect(jsonPath("$.content.length()").value(1))
          .andExpect(jsonPath("$.content[0].id").value((page == 0 ? other : user).toString()));
    }
    mvc.perform(read("/api/admin/users").param("search", prefix).param("role", "ADMIN"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(1))
        .andExpect(jsonPath("$.content[0].id").value(other.toString()));
    String otherAccess = login("other").token().accessToken();
    mvc.perform(
            as(read("/api/admin/users"), otherAccess)
                .param("search", prefix)
                .param("role", "ADMIN"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(1))
        .andExpect(jsonPath("$.content[0].id").value(actor.toString()));
    mvc.perform(
            read("/api/admin/users").param("search", prefix).param("page", "2").param("size", "1"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.content").isEmpty())
        .andExpect(jsonPath("$.totalElements").value(2))
        .andExpect(jsonPath("$.totalPages").value(2));
  }

  @Test
  void pendingListUsesPaginationAndOnlyPendingAccounts() throws Exception {
    create("user", "USER");
    create("mod", "MODERATOR");
    create("admin", "ADMIN");
    mvc.perform(read("/api/admin/users/pending").param("search", prefix).param("size", "1"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(2))
        .andExpect(jsonPath("$.content.length()").value(1))
        .andExpect(jsonPath("$.content[0].approvalStatus").value("PENDING"));
    mvc.perform(read("/api/admin/users/pending").param("search", prefix).param("role", "MODERATOR"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.totalElements").value(1));
    mvc.perform(read("/api/admin/users/pending").param("approvalStatus", "APPROVED"))
        .andExpect(status().isBadRequest());
  }

  @Test
  void invalidQueriesIdsAndStatusAreRejected() throws Exception {
    for (String[] parameter :
        List.of(
            new String[] {"page", "-1"},
            new String[] {"page", "bad"},
            new String[] {"size", "0"},
            new String[] {"size", "101"},
            new String[] {"sort", "email; DROP TABLE users"},
            new String[] {"direction", "sideways"},
            new String[] {"role", "SYSTEM_ADMIN"},
            new String[] {"status", "UNKNOWN"},
            new String[] {"approvalStatus", "UNKNOWN"},
            new String[] {"search", "x".repeat(255)})) {
      mvc.perform(read("/api/admin/users").param(parameter[0], parameter[1]))
          .andExpect(status().isBadRequest());
    }
    mvc.perform(read("/api/admin/users/not-a-uuid")).andExpect(status().isBadRequest());
    UUID missing = UUID.randomUUID();
    mvc.perform(read("/api/admin/users/" + missing)).andExpect(status().isNotFound());
    mvc.perform(write(post("/api/admin/users/" + missing + "/approve")))
        .andExpect(status().isNotFound());
    mvc.perform(write(post("/api/admin/users/" + missing + "/reject")))
        .andExpect(status().isNotFound());
    mvc.perform(
            write(patch("/api/admin/users/" + missing + "/status"))
                .content(json.writeValueAsString(Map.of("status", "LOCKED"))))
        .andExpect(status().isNotFound());
    mvc.perform(
            write(patch("/api/admin/users/" + actor + "/status"))
                .content("{\"status\":\"UNKNOWN\"}"))
        .andExpect(status().isBadRequest());
    mvc.perform(write(patch("/api/admin/users/" + actor + "/status")).content("{}"))
        .andExpect(status().isBadRequest());
  }

  @Test
  void onlyActiveApprovedAdminsCanManageAccountsAndWritesRequireCsrf() throws Exception {
    UUID pending = create("pending", "ADMIN");
    create("user", "USER");
    UUID moderator = create("moderator", "MODERATOR");
    approve(moderator);
    mvc.perform(get("/api/admin/users")).andExpect(status().isUnauthorized());
    for (String name : List.of("user", "moderator")) {
      String token = login(name).token().accessToken();
      mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token))
          .andExpect(status().isForbidden())
          .andExpect(jsonPath("$.code").value("FORBIDDEN"));
      mvc.perform(as(write(post("/api/admin/users/" + pending + "/approve")), token))
          .andExpect(status().isForbidden());
    }
    mvc.perform(
            post("/api/admin/users/" + pending + "/approve")
                .header("Authorization", "Bearer " + access))
        .andExpect(status().isForbidden());
    mvc.perform(
            post("/api/admin/users/" + pending + "/reject")
                .cookie(csrf)
                .header("X-XSRF-TOKEN", csrfToken))
        .andExpect(status().isUnauthorized());
    for (MockHttpServletRequestBuilder mutation :
        List.of(
            post("/api/admin/users/" + pending + "/reject"),
            patch("/api/admin/users/" + pending + "/status").content("{\"status\":\"LOCKED\"}"))) {
      mvc.perform(
              mutation.header("Authorization", "Bearer " + access).contentType("application/json"))
          .andExpect(status().isForbidden());
    }
    mvc.perform(
            post("/api/admin/users/" + pending + "/approve")
                .header("Authorization", "Bearer " + access)
                .cookie(csrf)
                .header("X-XSRF-TOKEN", "wrong-csrf-token"))
        .andExpect(status().isForbidden());
    database.update("UPDATE users SET status = 'LOCKED' WHERE id = ?", actor);
    mvc.perform(read("/api/admin/users")).andExpect(status().isUnauthorized());
    database.update(
        "UPDATE users SET status = 'ACTIVE', approval_status = 'PENDING' WHERE id = ?", actor);
    mvc.perform(read("/api/admin/users")).andExpect(status().isUnauthorized());
    database.update("UPDATE users SET approval_status = 'NOT_REQUIRED' WHERE id = ?", actor);
    mvc.perform(read("/api/admin/users")).andExpect(status().isForbidden());
  }

  @Test
  void approvedAdminHasEqualPrivilegesAndCanApproveOtherPrivilegedAccounts() throws Exception {
    UUID other = create("other", "ADMIN");
    UUID moderator = create("moderator", "MODERATOR");
    approve(other);
    String otherAccess = login("other").token().accessToken();
    mvc.perform(as(read("/api/admin/users"), otherAccess)).andExpect(status().isOk());
    mvc.perform(as(write(post("/api/admin/users/" + moderator + "/approve")), otherAccess))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.approvalStatus").value("APPROVED"))
        .andExpect(jsonPath("$.roles[0]").value("MODERATOR"));
    assertEquals("Bearer", login("moderator").token().tokenType());
    assertEquals(
        other,
        database.queryForObject(
            "SELECT actor_user_id FROM security_audit_logs WHERE user_id = ? AND event_type = 'ACCOUNT_APPROVED'",
            UUID.class,
            moderator));
    mvc.perform(write(post("/api/admin/users/" + moderator + "/approve")))
        .andExpect(status().isConflict());
    mvc.perform(write(post("/api/admin/users/" + moderator + "/reject")))
        .andExpect(status().isConflict());
    assertEquals(1, auditCount(moderator));
  }

  @Test
  void rejectsOnlyPendingPrivilegedAccountsAndRecordsActorAndTarget() throws Exception {
    UUID rejected = create("rejected", "ADMIN");
    UUID user = create("user", "USER");
    mvc.perform(write(post("/api/admin/users/" + rejected + "/reject")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.approvalStatus").value("REJECTED"));
    assertThrows(AuthException.class, () -> login("rejected"));
    assertEquals(
        actor,
        database.queryForObject(
            "SELECT actor_user_id FROM security_audit_logs WHERE user_id = ?",
            UUID.class,
            rejected));
    assertEquals(
        "REJECTED",
        database.queryForObject(
            "SELECT result FROM security_audit_logs WHERE user_id = ?", String.class, rejected));
    mvc.perform(write(post("/api/admin/users/" + rejected + "/reject")))
        .andExpect(status().isConflict());
    mvc.perform(write(post("/api/admin/users/" + user + "/approve")))
        .andExpect(status().isConflict());
    database.update("UPDATE users SET approval_status = 'PENDING' WHERE id = ?", user);
    mvc.perform(write(post("/api/admin/users/" + user + "/approve")))
        .andExpect(status().isConflict());
    assertEquals(1, auditCount(rejected));
    assertEquals(0, auditCount(user));
  }

  @Test
  void disablingAccountRevokesEverySessionAndReactivationDoesNotRestoreOldTokens()
      throws Exception {
    UUID user = create("user", "USER");
    var first = login("user");
    var second = login("user");
    change(user, "LOCKED", 200);
    assertThrows(AuthException.class, () -> login("user"));
    for (String token : List.of(first.token().accessToken(), second.token().accessToken())) {
      mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
          .andExpect(status().isUnauthorized());
    }
    mvc.perform(
            post("/api/auth/refresh")
                .cookie(csrf, new Cookie("lingolife_refresh", first.refreshToken()))
                .header("X-XSRF-TOKEN", csrfToken))
        .andExpect(status().isUnauthorized());
    assertEquals(
        0,
        database.queryForObject(
            "SELECT count(*) FROM auth_sessions WHERE user_id = ? AND revoked_at IS NULL",
            Integer.class,
            user));
    assertEquals(
        0,
        database.queryForObject(
            "SELECT count(*) FROM refresh_tokens t JOIN auth_sessions s ON s.id = t.session_id WHERE s.user_id = ? AND t.revoked_at IS NULL",
            Integer.class,
            user));
    change(user, "ACTIVE", 200);
    mvc.perform(
            get("/api/auth/me").header("Authorization", "Bearer " + first.token().accessToken()))
        .andExpect(status().isUnauthorized());
    assertEquals("Bearer", login("user").token().tokenType());
    change(user, "INACTIVE", 200);
    assertThrows(AuthException.class, () -> login("user"));
    assertEquals(3, auditCount(user));
    assertEquals(
        3L, database.queryForObject("SELECT version FROM users WHERE id = ?", Long.class, user));
  }

  @Test
  void cannotDisableYourselfOrLastActiveAdminAndNoopDoesNotWriteAudit() throws Exception {
    change(actor, "LOCKED", 409);
    assertEquals(0, auditCount(actor));
    UUID other = create("other", "ADMIN");
    approve(other);
    mvc.perform(
            write(patch("/api/admin/users/" + actor + "/status"))
                .content(json.writeValueAsString(Map.of("status", "INACTIVE"))))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("SELF_STATUS_CHANGE"));
    change(actor, "ACTIVE", 200);
    assertEquals(0, auditCount(actor));
    change(other, "LOCKED", 200);
    mvc.perform(
            write(patch("/api/admin/users/" + actor + "/status"))
                .content(json.writeValueAsString(Map.of("status", "LOCKED"))))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("LAST_ADMIN"));
  }

  @Test
  void concurrentDecisionsHaveOneWinnerAndOneAuditRecord() throws Exception {
    UUID pending = create("pending", "ADMIN");
    List<Integer> statuses =
        concurrently(
            () -> administration.approve(actor, pending),
            () -> administration.reject(actor, pending));
    assertTrue(statuses.contains(200));
    assertTrue(statuses.contains(409));
    assertEquals(1, auditCount(pending));
  }

  @Test
  void concurrentAdminsCannotDisableEachOtherAndLeaveNoActiveAdmin() throws Exception {
    UUID other = create("other", "ADMIN");
    approve(other);
    List<Integer> statuses =
        concurrently(
            () -> administration.changeStatus(actor, other, "LOCKED"),
            () -> administration.changeStatus(other, actor, "LOCKED"));
    assertTrue(statuses.contains(200));
    assertTrue(statuses.contains(403));
    assertEquals(
        1,
        database.queryForObject(
            "SELECT count(*) FROM users WHERE id IN (?, ?) AND status = 'ACTIVE' AND approval_status = 'APPROVED'",
            Integer.class,
            actor,
            other));
  }

  @Test
  void csrfEndpointMigratesLegacyCookiePathAndSwaggerRequiresBothSchemesForWrites()
      throws Exception {
    MvcResult csrfResult =
        mvc.perform(get("/api/auth/csrf").cookie(new Cookie("XSRF-TOKEN", "legacy-csrf-fixture")))
            .andExpect(status().isOk())
            .andReturn();
    Cookie migrated = csrfResult.getResponse().getCookie("XSRF-TOKEN");
    assertEquals("/api", migrated.getPath());
    assertTrue(migrated.isHttpOnly());
    assertTrue(
        csrfResult.getResponse().getHeaders("Set-Cookie").stream()
            .anyMatch(value -> value.contains("Path=/api/auth") && value.contains("Max-Age=0")));
    UUID pending = create("pending", "MODERATOR");
    mvc.perform(
            post("/api/admin/users/" + pending + "/approve")
                .header("Authorization", "Bearer " + access)
                .cookie(migrated)
                .header("X-XSRF-TOKEN", body(csrfResult).path("token").asText()))
        .andExpect(status().isOk());
    JsonNode spec = body(mvc.perform(get("/v3/api-docs")).andExpect(status().isOk()).andReturn());
    for (String operation : List.of("approve", "reject")) {
      JsonNode required =
          spec.path("paths")
              .path("/api/admin/users/{id}/" + operation)
              .path("post")
              .path("security");
      assertEquals(1, required.size());
      assertTrue(required.get(0).has("bearerAuth"));
      assertTrue(required.get(0).has("csrfToken"));
    }
    JsonNode required =
        spec.path("paths")
            .path("/api/admin/users/{id}/status")
            .path("patch")
            .path("security")
            .get(0);
    assertTrue(required.has("bearerAuth"));
    assertTrue(required.has("csrfToken"));
  }

  private List<Integer> concurrently(Callable<?> firstAction, Callable<?> secondAction)
      throws Exception {
    var ready = new CountDownLatch(2);
    var start = new CountDownLatch(1);
    try (var executor = Executors.newFixedThreadPool(2)) {
      var first = executor.submit(concurrentAction(firstAction, ready, start));
      var second = executor.submit(concurrentAction(secondAction, ready, start));
      assertTrue(ready.await(10, TimeUnit.SECONDS));
      start.countDown();
      return List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS));
    }
  }

  private Callable<Integer> concurrentAction(
      Callable<?> action, CountDownLatch ready, CountDownLatch start) {
    return () -> {
      ready.countDown();
      if (!start.await(10, TimeUnit.SECONDS)) {
        throw new IllegalStateException("Admin action timed out");
      }
      try {
        action.call();
        return 200;
      } catch (AuthException error) {
        return error.status().value();
      }
    };
  }

  private RegisterRequest request(String name, String role) {
    String username = prefix + "_" + name;
    return new RegisterRequest(username + "@example.com", username, PASSWORD, name, role);
  }

  private UUID create(String name, String role) {
    UUID id = accounts.register(request(name, role)).id();
    fixtures.add(id);
    return id;
  }

  private AuthService.LoginResult login(String name) {
    return auth.login(new LoginRequest(prefix + "_" + name, PASSWORD));
  }

  private MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder request, String token) {
    return request.with(
        mock -> {
          mock.removeHeader("Authorization");
          mock.addHeader("Authorization", "Bearer " + token);
          return mock;
        });
  }

  private MockHttpServletRequestBuilder read(String path) {
    return get(path).header("Authorization", "Bearer " + access);
  }

  private MockHttpServletRequestBuilder write(MockHttpServletRequestBuilder request) {
    return request
        .header("Authorization", "Bearer " + access)
        .cookie(csrf)
        .header("X-XSRF-TOKEN", csrfToken)
        .contentType("application/json");
  }

  private void approve(UUID id) throws Exception {
    mvc.perform(write(post("/api/admin/users/" + id + "/approve"))).andExpect(status().isOk());
  }

  private void change(UUID id, String state, int expected) throws Exception {
    mvc.perform(
            write(patch("/api/admin/users/" + id + "/status"))
                .content(json.writeValueAsString(Map.of("status", state))))
        .andExpect(status().is(expected));
  }

  private int auditCount(UUID id) {
    return database.queryForObject(
        "SELECT count(*) FROM security_audit_logs WHERE user_id = ?", Integer.class, id);
  }

  private JsonNode body(MvcResult result) throws Exception {
    return json.readTree(result.getResponse().getContentAsString());
  }
}
