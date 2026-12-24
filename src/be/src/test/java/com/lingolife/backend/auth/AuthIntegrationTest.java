package com.lingolife.backend.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.common.exception.AppException;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
class AuthIntegrationTest {
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate database;
  @Autowired PasswordEncoder passwords;
  @Autowired JwtEncoder encoder;
  @Autowired com.lingolife.backend.auth.service.AuthService auth;
  private String username;
  private String email;
  private Cookie csrfCookie;
  private String csrfToken;
  private static final String PASSWORD = "Correct-password-123";

  @BeforeEach
  void prepare() throws Exception {
    username = "auth_test_" + UUID.randomUUID().toString().replace("-", "");
    email = username + "@example.com";
    MvcResult result = mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andReturn();
    csrfCookie = result.getResponse().getCookie("XSRF-TOKEN");
    csrfToken = body(result).path("token").asText();
    assertNotNull(csrfCookie);
  }

  @AfterEach
  void cleanup() {
    database.update("DELETE FROM users WHERE username = ?", username);
  }

  @Test
  void registerStoresHashAndDefaultRoleAndRejectsDuplicates() throws Exception {
    JsonNode account = register();
    assertFalse(account.has("passwordHash"));
    assertFalse(account.has("password"));
    assertEquals("USER", account.path("roles").get(0).asText());
    assertEquals("ACTIVE", account.path("status").asText());
    assertEquals("NOT_REQUIRED", account.path("approvalStatus").asText());
    assertFalse(account.path("emailVerified").asBoolean());
    String hash =
        database.queryForObject(
            "SELECT password_hash FROM users WHERE username = ?", String.class, username);
    assertNotEquals(PASSWORD, hash);
    assertTrue(passwords.matches(PASSWORD, hash));
    mvc.perform(write("/register", registration(email.toUpperCase(), username + "x", PASSWORD)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ACCOUNT_EXISTS"));
    mvc.perform(
            write("/register", registration("other-" + email, username.toUpperCase(), PASSWORD)))
        .andExpect(status().isConflict());
  }

  @Test
  void loginByEmailAndUsernameAndReadOnlyOwnAccount() throws Exception {
    JsonNode account = register();
    MvcResult login = login(email.toUpperCase(), PASSWORD, 200);
    String access = body(login).path("accessToken").asText();
    assertFalse(body(login).has("refreshToken"));
    assertEquals("Bearer", body(login).path("tokenType").asText());
    assertEquals(900, body(login).path("expiresIn").asInt());
    assertTrue(login.getResponse().getHeader("Cache-Control").contains("no-store"));
    Cookie refresh = login.getResponse().getCookie("lingolife_refresh");
    assertNotNull(refresh);
    assertTrue(refresh.isHttpOnly());
    assertEquals("/api/auth", refresh.getPath());
    assertTrue(login.getResponse().getHeader("Set-Cookie").contains("SameSite=Strict"));
    byte[] expectedHash =
        java.security.MessageDigest.getInstance("SHA-256")
            .digest(java.util.Base64.getUrlDecoder().decode(refresh.getValue()));
    byte[] storedHash =
        database.queryForObject(
            "SELECT token_hash FROM refresh_tokens WHERE session_id IN (SELECT s.id FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE u.username = ?)",
            byte[].class,
            username);
    org.junit.jupiter.api.Assertions.assertArrayEquals(expectedHash, storedHash);
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + access))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(account.path("id").asInt()))
        .andExpect(jsonPath("$.username").value(username))
        .andExpect(jsonPath("$.passwordHash").doesNotExist());
    login(username.toUpperCase(), PASSWORD, 200);
    mvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer invalid"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void badCredentialsAndLockedAccountsAreRejected() throws Exception {
    register();
    login(email, "wrong-password", 401);
    login("unknown@example.com", PASSWORD, 401);
    database.update("UPDATE users SET status = 'LOCKED' WHERE username = ?", username);
    login(email, PASSWORD, 401);
    database.update("UPDATE users SET status = 'INACTIVE' WHERE username = ?", username);
    login(email, PASSWORD, 401);
  }

  @Test
  void refreshRotatesAndReuseCommitsRevocation() throws Exception {
    register();
    MvcResult login = login(username, PASSWORD, 200);
    Cookie old = login.getResponse().getCookie("lingolife_refresh");
    MvcResult refreshed =
        mvc.perform(write("/refresh", null).cookie(old)).andExpect(status().isOk()).andReturn();
    Cookie next = refreshed.getResponse().getCookie("lingolife_refresh");
    assertNotEquals(old.getValue(), next.getValue());
    String access = body(refreshed).path("accessToken").asText();
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + access))
        .andExpect(status().isOk());
    mvc.perform(write("/refresh", null).cookie(old)).andExpect(status().isUnauthorized());
    mvc.perform(write("/refresh", null).cookie(next)).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + access))
        .andExpect(status().isUnauthorized());
    assertEquals(
        1,
        database.queryForObject(
            """
        SELECT count(*) FROM security_audit_logs a JOIN users u ON u.id = a.user_id
        WHERE u.username = ? AND a.event_type = 'REFRESH_REUSE'
        """,
            Integer.class,
            username));
  }

  @Test
  void logoutRevokesCurrentSessionButLeavesOtherDeviceActive() throws Exception {
    register();
    MvcResult first = login(username, PASSWORD, 200);
    MvcResult second = login(username, PASSWORD, 200);
    Cookie refresh = first.getResponse().getCookie("lingolife_refresh");
    mvc.perform(write("/logout", null).cookie(refresh))
        .andExpect(status().isNoContent())
        .andExpect(cookie().maxAge("lingolife_refresh", 0));
    mvc.perform(
            get("/api/auth/me")
                .header("Authorization", "Bearer " + body(first).path("accessToken").asText()))
        .andExpect(status().isUnauthorized());
    mvc.perform(
            get("/api/auth/me")
                .header("Authorization", "Bearer " + body(second).path("accessToken").asText()))
        .andExpect(status().isOk());
    mvc.perform(write("/refresh", null).cookie(refresh)).andExpect(status().isUnauthorized());
    mvc.perform(write("/logout", null).cookie(refresh)).andExpect(status().isNoContent());
    mvc.perform(write("/logout", null)).andExpect(status().isNoContent());
  }

  @Test
  void expiredSessionAndRefreshTokenAndDisabledAccountCannotRefresh() throws Exception {
    register();
    MvcResult login = login(username, PASSWORD, 200);
    Cookie refresh = login.getResponse().getCookie("lingolife_refresh");
    database.update(
        """
        UPDATE refresh_tokens SET issued_at = now() - interval '2 days', expires_at = now() - interval '1 day'
        WHERE session_id IN (SELECT s.id FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE u.username = ?)
        """,
        username);
    mvc.perform(write("/refresh", null).cookie(refresh)).andExpect(status().isUnauthorized());
    MvcResult active = login(username, PASSWORD, 200);
    database.update("UPDATE users SET status = 'LOCKED' WHERE username = ?", username);
    mvc.perform(write("/refresh", null).cookie(active.getResponse().getCookie("lingolife_refresh")))
        .andExpect(status().isUnauthorized());
    mvc.perform(
            get("/api/auth/me")
                .header("Authorization", "Bearer " + body(active).path("accessToken").asText()))
        .andExpect(status().isUnauthorized());
    database.update("UPDATE users SET status = 'ACTIVE' WHERE username = ?", username);
    database.update(
        """
        UPDATE auth_sessions SET created_at = now() - interval '2 days', expires_at = now() - interval '1 day'
        WHERE user_id = (SELECT id FROM users WHERE username = ?)
        """,
        username);
    mvc.perform(
            get("/api/auth/me")
                .header("Authorization", "Bearer " + body(active).path("accessToken").asText()))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void csrfAndValidationProtectAllMutatingEndpoints() throws Exception {
    for (String endpoint : new String[] {"/register", "/login", "/refresh", "/logout"}) {
      mvc.perform(post("/api/auth" + endpoint).contentType("application/json").content("{}"))
          .andExpect(status().isForbidden())
          .andExpect(jsonPath("$.code").value("FORBIDDEN"));
      mvc.perform(post("/api/auth" + endpoint).cookie(csrfCookie).header("X-XSRF-TOKEN", "wrong"))
          .andExpect(status().isForbidden());
    }
    for (Map<String, String> invalid :
        java.util.List.of(
            registration("invalid", username, PASSWORD),
            registration(email, "bad@name", PASSWORD),
            registration(email, username, "short"),
            registration(email, username, "é".repeat(37)),
            registration(email, username, PASSWORD + "x".repeat(72)))) {
      mvc.perform(write("/register", invalid)).andExpect(status().isBadRequest());
    }
    mvc.perform(
            write(
                "/register",
                Map.of(
                    "email",
                    email,
                    "username",
                    username,
                    "password",
                    PASSWORD,
                    "displayName",
                    "  ")))
        .andExpect(status().isBadRequest());
    mvc.perform(write("/login", Map.of("identifier", email, "password", "é".repeat(37))))
        .andExpect(status().isBadRequest());
    mvc.perform(write("/login", null).content("{"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    mvc.perform(write("/refresh", null)).andExpect(status().isUnauthorized());
    mvc.perform(write("/refresh", null).cookie(new Cookie("lingolife_refresh", "invalid")))
        .andExpect(status().isUnauthorized());
    mvc.perform(write("/register", registration(email, username, "é".repeat(36))))
        .andExpect(status().isCreated());
  }

  @Test
  void rejectsExpiredJwtAndInvalidIssuerAudienceAndSessionClaims() throws Exception {
    JsonNode account = register();
    MvcResult login = login(username, PASSWORD, 200);
    String session =
        database
            .queryForObject(
                "SELECT s.id FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE u.username = ?",
                Long.class,
                username)
            .toString();
    Instant now = Instant.now();
    var base =
        JwtClaimsSet.builder()
            .issuer("lingolife")
            .subject(account.path("id").asText())
            .audience(java.util.List.of("lingolife-api"))
            .issuedAt(now.minusSeconds(300))
            .claim("sid", session);
    assertRejected(base.expiresAt(now.minusSeconds(120)).build());
    assertRejected(base.expiresAt(now.plusSeconds(300)).issuer("other").build());
    assertRejected(base.issuer("lingolife").audience(java.util.List.of("other")).build());
    assertRejected(
        base.audience(java.util.List.of("lingolife-api")).claim("sid", "invalid").build());
    assertRejected(base.claim("sid", session).subject(UUID.randomUUID().toString()).build());
    String access = body(login).path("accessToken").asText();
    mvc.perform(
            get("/api/auth/me")
                .header(
                    "Authorization",
                    "Bearer " + access.substring(0, access.length() - 5) + "abcde"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void concurrentRefreshAllowsOneSuccessAndRevokesReusedSession() throws Exception {
    register();
    MvcResult login = login(username, PASSWORD, 200);
    String credential = login.getResponse().getCookie("lingolife_refresh").getValue();
    var ready = new java.util.concurrent.CountDownLatch(2);
    var start = new java.util.concurrent.CountDownLatch(1);
    try (var executor = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      java.util.concurrent.Callable<Boolean> refresh =
          () -> {
            ready.countDown();
            if (!start.await(10, java.util.concurrent.TimeUnit.SECONDS)) {
              throw new IllegalStateException("Concurrent refresh did not start");
            }
            try {
              auth.refresh(credential);
              return true;
            } catch (AppException rejected) {
              return false;
            }
          };
      var first = executor.submit(refresh);
      var second = executor.submit(refresh);
      assertTrue(ready.await(10, java.util.concurrent.TimeUnit.SECONDS));
      start.countDown();
      int successes =
          (first.get(15, java.util.concurrent.TimeUnit.SECONDS) ? 1 : 0)
              + (second.get(15, java.util.concurrent.TimeUnit.SECONDS) ? 1 : 0);
      // One request may be revoked by its concurrent successor before its active-session check.
      assertTrue(successes <= 1);
    }
    assertEquals(
        0,
        database.queryForObject(
            """
        SELECT count(*) FROM auth_sessions s JOIN users u ON u.id = s.user_id
        WHERE u.username = ? AND s.revoked_at IS NULL
        """,
            Integer.class,
            username));
    assertEquals(
        0,
        database.queryForObject(
            """
        SELECT count(*) FROM refresh_tokens t JOIN auth_sessions s ON s.id = t.session_id
        JOIN users u ON u.id = s.user_id WHERE u.username = ? AND t.revoked_at IS NULL
        """,
            Integer.class,
            username));
    mvc.perform(
            get("/api/auth/me")
                .header("Authorization", "Bearer " + body(login).path("accessToken").asText()))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void swaggerDocumentsCsrfAndBearerWithoutExposingInternalParameters() throws Exception {
    mvc.perform(get("/swagger-ui.html")).andExpect(status().is3xxRedirection());
    mvc.perform(get("/swagger-ui/index.html")).andExpect(status().isOk());
    JsonNode spec = body(mvc.perform(get("/v3/api-docs")).andExpect(status().isOk()).andReturn());
    assertEquals("LingoLife API", spec.path("info").path("title").asText());
    JsonNode schemes = spec.path("components").path("securitySchemes");
    assertEquals("bearer", schemes.path("bearerAuth").path("scheme").asText());
    assertEquals("X-XSRF-TOKEN", schemes.path("csrfToken").path("name").asText());
    JsonNode paths = spec.path("paths");
    assertTrue(paths.path("/api/auth/me").path("get").path("security").get(0).has("bearerAuth"));
    assertFalse(paths.path("/api/auth/me").path("get").has("parameters"));
    assertFalse(paths.path("/api/auth/csrf").path("get").has("parameters"));
    for (String endpoint : new String[] {"register", "login", "refresh", "logout"}) {
      JsonNode operation = paths.path("/api/auth/" + endpoint).path("post");
      assertTrue(operation.path("security").get(0).has("csrfToken"));
      assertFalse(operation.path("security").get(0).has("bearerAuth"));
      assertFalse(operation.has("parameters"));
    }
    JsonNode properties =
        spec.path("components").path("schemas").path("RegisterRequest").path("properties");
    assertFalse(properties.has("passwordWithinByteLimit"));
    assertEquals("password", properties.path("password").path("format").asText());
    assertTrue(properties.path("password").path("writeOnly").asBoolean());
    assertEquals(
        java.util.List.of("USER", "ADMIN", "MODERATOR"),
        json.convertValue(properties.path("role").path("enum"), java.util.List.class));
    assertTrue(
        spec.path("components")
            .path("schemas")
            .path("RegisterRequest")
            .path("required")
            .toString()
            .contains("role"));
    JsonNode ui =
        body(
            mvc.perform(get("/v3/api-docs/swagger-config")).andExpect(status().isOk()).andReturn());
    assertTrue(ui.path("withCredentials").asBoolean());
    assertFalse(ui.path("persistAuthorization").asBoolean());
  }

  @Test
  void privilegedRegistrationStoresPendingRoleAndReservesEmailAndUsername() throws Exception {
    for (String role : java.util.List.of("ADMIN", "MODERATOR")) {
      var request = new java.util.HashMap<>(registration(email, username, PASSWORD));
      request.put("role", role);
      request.put("approvalStatus", "APPROVED"); // Client input cannot bypass approval.
      JsonNode account =
          body(
              mvc.perform(write("/register", request)).andExpect(status().isCreated()).andReturn());
      assertEquals("PENDING", account.path("approvalStatus").asText());
      assertEquals(role, account.path("roles").get(0).asText());
      assertFalse(account.has("accessToken"));
      login(username, PASSWORD, 401);
      assertEquals(
          0,
          database.queryForObject(
              "SELECT count(*) FROM auth_sessions WHERE user_id = ?",
              Integer.class,
              Long.valueOf(account.path("id").asText())));
      mvc.perform(
              write(
                  "/register",
                  registration(email.toUpperCase(java.util.Locale.ROOT), username + "x", PASSWORD)))
          .andExpect(status().isConflict());
      mvc.perform(
              write(
                  "/register",
                  registration(
                      "other-" + email, username.toUpperCase(java.util.Locale.ROOT), PASSWORD)))
          .andExpect(status().isConflict());
      database.update("UPDATE users SET approval_status = 'REJECTED' WHERE username = ?", username);
      mvc.perform(write("/register", request)).andExpect(status().isConflict());
      login(username, PASSWORD, 401);
      database.update("DELETE FROM users WHERE username = ?", username);
    }
  }

  @Test
  void registrationRequiresOneOfTheThreeSupportedRoles() throws Exception {
    var request = new java.util.HashMap<>(registration(email, username, PASSWORD));
    request.remove("role");
    mvc.perform(write("/register", request)).andExpect(status().isBadRequest());
    for (String role : java.util.List.of("", "user", "SYSTEM_ADMIN", "OWNER")) {
      request.put("role", role);
      mvc.perform(write("/register", request)).andExpect(status().isBadRequest());
    }
    request.put("role", null);
    mvc.perform(write("/register", request)).andExpect(status().isBadRequest());
    assertEquals(
        0,
        database.queryForObject(
            "SELECT count(*) FROM users WHERE username = ?", Integer.class, username));
  }

  @Test
  void pendingAndRejectedApprovalBlockLoginRefreshAndExistingAccessTokens() throws Exception {
    register();
    for (String approval : java.util.List.of("PENDING", "REJECTED")) {
      MvcResult login = login(username, PASSWORD, 200);
      String access = body(login).path("accessToken").asText();
      Cookie refresh = login.getResponse().getCookie("lingolife_refresh");
      database.update(
          "UPDATE users SET approval_status = ? WHERE username = ?", approval, username);
      login(username, PASSWORD, 401);
      mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + access))
          .andExpect(status().isUnauthorized());
      mvc.perform(write("/refresh", null).cookie(refresh)).andExpect(status().isUnauthorized());
      database.update(
          "UPDATE users SET approval_status = 'NOT_REQUIRED' WHERE username = ?", username);
    }
  }

  @Test
  void approvedAdminAndModeratorCanLoginWithTheirStoredRoles() throws Exception {
    for (String role : java.util.List.of("ADMIN", "MODERATOR")) {
      var request = new java.util.HashMap<>(registration(email, username, PASSWORD));
      request.put("role", role);
      mvc.perform(write("/register", request)).andExpect(status().isCreated());
      database.update("UPDATE users SET approval_status = 'APPROVED' WHERE username = ?", username);
      MvcResult login = login(username, PASSWORD, 200);
      mvc.perform(
              get("/api/auth/me")
                  .header("Authorization", "Bearer " + body(login).path("accessToken").asText()))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.roles[0]").value(role))
          .andExpect(jsonPath("$.approvalStatus").value("APPROVED"));
      mvc.perform(
              write("/refresh", null).cookie(login.getResponse().getCookie("lingolife_refresh")))
          .andExpect(status().isOk());
      database.update("DELETE FROM users WHERE username = ?", username);
    }
  }

  @Test
  void concurrentRegistrationCreatesOnlyOneAccount() throws Exception {
    var request = registration(email, username, PASSWORD);
    var ready = new java.util.concurrent.CountDownLatch(2);
    var start = new java.util.concurrent.CountDownLatch(1);
    try (var executor = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      java.util.concurrent.Callable<Integer> register =
          () -> {
            ready.countDown();
            if (!start.await(10, java.util.concurrent.TimeUnit.SECONDS)) {
              throw new IllegalStateException("Registration timed out");
            }
            return mvc.perform(write("/register", request)).andReturn().getResponse().getStatus();
          };
      var first = executor.submit(register);
      var second = executor.submit(register);
      assertTrue(ready.await(10, java.util.concurrent.TimeUnit.SECONDS));
      start.countDown();
      var statuses =
          java.util.List.of(
              first.get(15, java.util.concurrent.TimeUnit.SECONDS),
              second.get(15, java.util.concurrent.TimeUnit.SECONDS));
      assertTrue(statuses.contains(201));
      assertTrue(statuses.contains(409));
    }
    assertEquals(
        1,
        database.queryForObject(
            "SELECT count(*) FROM users WHERE username = ?", Integer.class, username));
  }

  private void assertRejected(JwtClaimsSet claims) throws Exception {
    String token =
        encoder
            .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
            .getTokenValue();
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
        .andExpect(status().isUnauthorized());
  }

  private Map<String, String> registration(String mail, String name, String password) {
    return Map.of(
        "email",
        mail,
        "username",
        name,
        "password",
        password,
        "displayName",
        "Test User",
        "role",
        "USER");
  }

  private JsonNode register() throws Exception {
    return body(
        mvc.perform(write("/register", registration(email, username, PASSWORD)))
            .andExpect(status().isCreated())
            .andReturn());
  }

  private MvcResult login(String identifier, String password, int expected) throws Exception {
    return mvc.perform(write("/login", Map.of("identifier", identifier, "password", password)))
        .andExpect(status().is(expected))
        .andReturn();
  }

  private MockHttpServletRequestBuilder write(String path, Object payload) throws Exception {
    var request =
        post("/api/auth" + path)
            .cookie(csrfCookie)
            .header("X-XSRF-TOKEN", csrfToken)
            .contentType("application/json");
    return payload == null ? request : request.content(json.writeValueAsString(payload));
  }

  private JsonNode body(MvcResult result) throws Exception {
    return json.readTree(result.getResponse().getContentAsString());
  }
}
