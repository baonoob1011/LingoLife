package com.lingolife.backend.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.service.AccountService;
import com.lingolife.backend.auth.service.AdminBootstrapService;
import com.lingolife.backend.common.exception.AppException;
import jakarta.servlet.http.Cookie;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest(properties = "auth.provider=keycloak")
@AutoConfigureMockMvc
class KeycloakIntegrationTest {
  private static final KeycloakTestServer IDENTITY = new KeycloakTestServer();
  private static final String PASSWORD = "Keycloak-test-password-123";
  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate database;
  @Autowired AccountService accounts;
  @Autowired AdminBootstrapService bootstrap;
  @Autowired com.lingolife.backend.auth.infrastructure.persistence.AccountPersistence repository;
  @Autowired org.springframework.security.crypto.password.PasswordEncoder passwords;
  private final List<Long> fixtures = new ArrayList<>();
  private Cookie csrf;
  private String csrfToken;

  @DynamicPropertySource
  static void properties(DynamicPropertyRegistry registry) {
    registry.add("keycloak.url", IDENTITY::url);
    registry.add("keycloak.issuer-uri", IDENTITY::issuer);
    registry.add("keycloak.realm", () -> "lingolife");
    registry.add("keycloak.audience", () -> "lingolife-api");
    registry.add("keycloak.client-id", () -> "lingolife-api");
    registry.add("keycloak.client-secret", () -> "test-client-secret");
    registry.add("keycloak.frontend-client-id", () -> "lingolife-fe");
  }

  @BeforeEach
  void prepare() throws Exception {
    IDENTITY.reset();
    MvcResult result = mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andReturn();
    csrf = result.getResponse().getCookie("XSRF-TOKEN");
    csrfToken = body(result).path("token").asText();
  }

  @AfterEach
  void cleanup() {
    IDENTITY.unavailable = false;
    IDENTITY.rejectUpdates = false;
    for (Long id : fixtures) database.update("DELETE FROM users WHERE id = ?", id);
  }

  @Test
  void registrationStoresOnlyExternalIdentityAndEnablesEmailVerificationForAllRoles()
      throws Exception {
    for (String role : List.of("USER", "ADMIN", "MODERATOR")) {
      String username = name();
      JsonNode result =
          body(
              mvc.perform(
                      write(
                          post("/api/auth/register"),
                          null,
                          Map.of(
                              "username",
                              username,
                              "email",
                              username + "@example.com",
                              "password",
                              PASSWORD,
                              "displayName",
                              "Test Person",
                              "role",
                              role)))
                  .andExpect(status().isCreated())
                  .andReturn());
      Long id = track(result);
      assertNull(
          database.queryForObject(
              "SELECT password_hash FROM users WHERE id = ?", String.class, id));
      String subject = subject(id);
      assertNotEquals(id.toString(), subject);
      assertTrue(IDENTITY.users.get(subject).path("enabled").asBoolean());
      assertTrue(IDENTITY.verificationEmails.contains(subject));
      assertEquals(
          role.equals("USER") ? "NOT_REQUIRED" : "PENDING", result.path("approvalStatus").asText());
      mvc.perform(
              write(
                  post("/api/auth/register"),
                  null,
                  Map.of(
                      "username",
                      username,
                      "email",
                      username + "@example.com",
                      "password",
                      PASSWORD,
                      "displayName",
                      "Test Person",
                      "role",
                      role)))
          .andExpect(status().isConflict());
    }
  }

  @Test
  void existingIdentityMustEnrollAndCannotSelfPromoteOrTrustTokenRoles() throws Exception {
    String subject = IDENTITY.addUser(name());
    String token = IDENTITY.token(subject);
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("ACCOUNT_NOT_REGISTERED"));
    JsonNode result =
        body(
            mvc.perform(write(post("/api/auth/enroll"), token, Map.of("role", "USER")))
                .andExpect(status().isOk())
                .andReturn());
    track(result);
    mvc.perform(write(post("/api/auth/enroll"), token, Map.of("role", "ADMIN")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.roles[0]").value("USER"));
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(result.path("id").asInt()));
    mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token))
        .andExpect(status().isForbidden());
  }

  @Test
  void pendingEnrollmentIsBlockedAndEmailDoesNotLinkAnExistingIdentity() throws Exception {
    Long local = register("USER");
    String external = IDENTITY.addUser(name());
    IDENTITY
        .users
        .get(external)
        .put(
            "email",
            database.queryForObject("SELECT email FROM users WHERE id = ?", String.class, local));
    mvc.perform(write(post("/api/auth/enroll"), IDENTITY.token(external), Map.of("role", "USER")))
        .andExpect(status().isConflict());
    String pending = IDENTITY.addUser(name());
    String token = IDENTITY.token(pending);
    JsonNode result =
        body(
            mvc.perform(write(post("/api/auth/enroll"), token, Map.of("role", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"))
                .andReturn());
    track(result);
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void bootstrapAndApprovalProvisionEqualAdminsAndStatusRevokesTheirSessions() throws Exception {
    String username = name();
    RegisterRequest credentials =
        new RegisterRequest(username + "@example.com", username, PASSWORD, "System Admin", "ADMIN");
    assertTrue(bootstrap.createIfMissing(credentials));
    Long admin =
        database.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);
    fixtures.add(admin);
    assertFalse(bootstrap.createIfMissing(null));
    String token = IDENTITY.token(subject(admin));
    Long pending = register("ADMIN");
    mvc.perform(write(post("/api/admin/users/" + pending + "/approve"), token, null))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.approvalStatus").value("APPROVED"));
    assertTrue(IDENTITY.users.get(subject(pending)).path("enabled").asBoolean());
    String secondAdmin = IDENTITY.token(subject(pending));
    mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + secondAdmin))
        .andExpect(status().isOk());
    mvc.perform(
            write(
                patch("/api/admin/users/" + pending + "/status"),
                token,
                Map.of("status", "LOCKED")))
        .andExpect(status().isOk());
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + secondAdmin))
        .andExpect(status().isUnauthorized());
    mvc.perform(
            write(
                patch("/api/admin/users/" + pending + "/status"),
                token,
                Map.of("status", "ACTIVE")))
        .andExpect(status().isOk());
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + secondAdmin))
        .andExpect(status().isUnauthorized());
    Long rejected = register("MODERATOR");
    mvc.perform(write(post("/api/admin/users/" + rejected + "/reject"), token, null))
        .andExpect(status().isOk());
    assertFalse(IDENTITY.users.get(subject(rejected)).path("enabled").asBoolean());
  }

  @Test
  void profileNoOpAndRenamePreserveIdentityAndRollBackOnProviderConflictOrFailure()
      throws Exception {
    Long id = register("USER");
    String sub = subject(id);
    String username = IDENTITY.users.get(sub).path("username").asText();
    String token = IDENTITY.token(sub);
    mvc.perform(
            write(
                patch("/api/auth/me"),
                token,
                Map.of("username", username, "displayName", "Test Person")))
        .andExpect(status().isOk());
    assertEquals(
        0L, database.queryForObject("SELECT version FROM users WHERE id = ?", Long.class, id));
    String renamed = name();
    mvc.perform(
            write(
                patch("/api/auth/me"),
                token,
                Map.of("username", renamed, "displayName", "New Name")))
        .andExpect(status().isOk());
    assertEquals(renamed, IDENTITY.users.get(sub).path("username").asText());
    String occupied = name();
    IDENTITY.addUser(occupied);
    mvc.perform(
            write(
                patch("/api/auth/me"),
                token,
                Map.of("username", occupied, "displayName", "New Name")))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("USERNAME_EXISTS"));
    IDENTITY.rejectUpdates = true;
    mvc.perform(
            write(
                patch("/api/auth/me"),
                token,
                Map.of("username", name(), "displayName", "Lost Name")))
        .andExpect(status().isServiceUnavailable());
    assertEquals(
        renamed,
        database.queryForObject("SELECT username FROM users WHERE id = ?", String.class, id));
    assertEquals(
        "New Name",
        database.queryForObject("SELECT display_name FROM users WHERE id = ?", String.class, id));
  }

  @Test
  void logoutRevokesOnlyCurrentSessionAndRequiresCsrf() throws Exception {
    Long id = register("USER");
    String first = IDENTITY.token(subject(id));
    String second = IDENTITY.token(subject(id));
    mvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + first))
        .andExpect(status().isForbidden());
    mvc.perform(write(post("/api/auth/logout"), first, null)).andExpect(status().isNoContent());
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + first))
        .andExpect(status().isUnauthorized());
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + second))
        .andExpect(status().isOk());
  }

  @Test
  void wrongAudienceExpiredAndIdTokensAreRejectedAndProviderOutageFailsClosed() throws Exception {
    Long id = register("USER");
    String sub = subject(id);
    for (String token :
        List.of(
            IDENTITY.token(sub, "other-api", "Bearer", 300),
            IDENTITY.token(sub, "lingolife-api", "Bearer", -120),
            IDENTITY.token(sub, "lingolife-api", "ID", 300))) {
      mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
          .andExpect(status().isUnauthorized());
    }
    String valid = IDENTITY.token(sub);
    IDENTITY.unavailable = true;
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + valid))
        .andExpect(status().isServiceUnavailable());
  }

  @Test
  void registrationFailureCleansUpCreatedIdentityAndPublicConfigurationExposesNoSecret()
      throws Exception {
    int before = IDENTITY.users.size();
    IDENTITY.rejectUpdates = true;
    assertThrows(RuntimeException.class, () -> register("USER"));
    assertEquals(before, IDENTITY.users.size());
    mvc.perform(get("/api/auth/config"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.clientId").value("lingolife-fe"))
        .andExpect(jsonPath("$.clientSecret").doesNotExist());
    JsonNode spec = body(mvc.perform(get("/v3/api-docs")).andExpect(status().isOk()).andReturn());
    assertEquals("oauth2", spec.at("/components/securitySchemes/bearerAuth/type").asText());
    assertFalse(spec.path("paths").has("/api/auth/login"));
    assertFalse(spec.path("paths").has("/api/auth/refresh"));
    assertFalse(spec.toString().contains("test-client-secret"));
  }

  @Test
  void legacyAdminMigrationRequiresMatchingCredentialsAndPreservesItsId() {
    String username = name();
    var now = java.time.OffsetDateTime.now(java.time.ZoneOffset.UTC);
    var legacy =
        repository.insert(
            new com.lingolife.backend.auth.domain.User(
                null,
                username + "@example.com",
                username,
                passwords.encode(PASSWORD),
                "Legacy Admin",
                "ACTIVE",
                "APPROVED",
                false,
                now,
                null,
                null),
            now);
    Long id = legacy.id();
    fixtures.add(id);
    repository.assignRole(id, "ADMIN");
    assertThrows(
        AppException.class,
        () ->
            bootstrap.createIfMissing(
                new RegisterRequest(
                    username + "@example.com",
                    username,
                    "Wrong-password-123",
                    "Legacy Admin",
                    "ADMIN")));
    assertTrue(IDENTITY.users.isEmpty());
    assertTrue(
        bootstrap.createIfMissing(
            new RegisterRequest(
                username + "@example.com", username, PASSWORD, "Legacy Admin", "ADMIN")));
    assertNull(repository.findById(id).orElseThrow().passwordHash());
    assertEquals(IDENTITY.issuer(), repository.findById(id).orElseThrow().identityIssuer());
    assertTrue(IDENTITY.users.get(subject(id)).path("enabled").asBoolean());
  }

  @Test
  void issuerAndSignatureAreVerifiedBeforeCallingIdentityProvider() throws Exception {
    Long id = register("USER");
    var original = com.nimbusds.jwt.SignedJWT.parse(IDENTITY.token(subject(id)));
    var wrongIssuer =
        new com.nimbusds.jwt.SignedJWT(
            original.getHeader(),
            new com.nimbusds.jwt.JWTClaimsSet.Builder(original.getJWTClaimsSet())
                .issuer("https://other.example/realms/lingolife")
                .build());
    wrongIssuer.sign(new com.nimbusds.jose.crypto.RSASSASigner(IDENTITY.key));
    var wrongKey = new com.nimbusds.jwt.SignedJWT(original.getHeader(), original.getJWTClaimsSet());
    wrongKey.sign(
        new com.nimbusds.jose.crypto.RSASSASigner(
            new com.nimbusds.jose.jwk.gen.RSAKeyGenerator(2048).generate()));
    for (String token : List.of(wrongIssuer.serialize(), wrongKey.serialize())) {
      mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
          .andExpect(status().isUnauthorized());
    }
  }

  @Test
  void registrationSendsVerificationEmailWithoutStoringAnApplicationToken() {
    Long id = register("USER");
    assertEquals(List.of(subject(id)), IDENTITY.verificationEmails);
    assertFalse(repository.findById(id).orElseThrow().emailVerified());
    assertEquals(
        0,
        database.queryForObject(
            "SELECT count(*) FROM verification_tokens WHERE user_id = ?", Integer.class, id));
  }

  @Test
  void smtpFailureRollsBackRegistrationAndCleansUpTheCreatedIdentity() throws Exception {
    IDENTITY.rejectEmail = true;
    String username = name();
    mvc.perform(
            write(
                post("/api/auth/register"),
                null,
                Map.of(
                    "username",
                    username,
                    "email",
                    username + "@example.com",
                    "password",
                    PASSWORD,
                    "displayName",
                    "Test Person",
                    "role",
                    "USER")))
        .andExpect(status().isServiceUnavailable())
        .andExpect(jsonPath("$.code").value("EMAIL_VERIFICATION_SEND_FAILED"));
    assertEquals(
        0,
        database.queryForObject(
            "SELECT count(*) FROM users WHERE username = ?", Integer.class, username));
    assertTrue(IDENTITY.users.isEmpty());
  }

  @Test
  void verificationStateSyncsFromCurrentProviderProfileWithoutChangingRolesOrRewritingNoOps()
      throws Exception {
    Long id = register("USER");
    String sub = subject(id);
    String token = IDENTITY.token(sub);
    IDENTITY.users.get(sub).put("emailVerified", true);
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.emailVerified").value(true))
        .andExpect(jsonPath("$.roles[0]").value("USER"));
    assertTrue(repository.findById(id).orElseThrow().emailVerified());
    Long version =
        database.queryForObject("SELECT version FROM users WHERE id = ?", Long.class, id);
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
        .andExpect(status().isOk());
    assertEquals(
        version, database.queryForObject("SELECT version FROM users WHERE id = ?", Long.class, id));
    IDENTITY.users.get(sub).put("emailVerified", false);
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.emailVerified").value(false));
    assertFalse(repository.findById(id).orElseThrow().emailVerified());
  }

  @Test
  void verificationOfAnotherEmailDoesNotVerifyTheEmailStoredInLingoLife() throws Exception {
    Long id = register("USER");
    String sub = subject(id);
    String email = repository.findById(id).orElseThrow().email();
    IDENTITY.users.get(sub).put("emailVerified", true).put("email", "different@example.com");
    mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + IDENTITY.token(sub)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.emailVerified").value(false))
        .andExpect(jsonPath("$.email").value(email));
    assertFalse(repository.findById(id).orElseThrow().emailVerified());
  }

  @Test
  void privilegedApplicantsReceiveEmailAndVerificationDoesNotGrantApplicationAccess()
      throws Exception {
    for (String role : List.of("ADMIN", "MODERATOR")) {
      Long id = register(role);
      String sub = subject(id);
      assertTrue(IDENTITY.verificationEmails.contains(sub));
      assertTrue(IDENTITY.users.get(sub).path("enabled").asBoolean());
      IDENTITY.users.get(sub).put("emailVerified", true);
      String token = IDENTITY.token(sub);
      mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
          .andExpect(status().isUnauthorized());
      assertTrue(repository.findById(id).orElseThrow().emailVerified());
      assertEquals("PENDING", repository.findById(id).orElseThrow().approvalStatus());
      mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token))
          .andExpect(status().isUnauthorized());
    }
  }

  private Long register(String role) {
    String username = name();
    Long id =
        accounts
            .register(
                new RegisterRequest(
                    username + "@example.com", username, PASSWORD, "Test Person", role))
            .id();
    fixtures.add(id);
    return id;
  }

  private Long track(JsonNode result) {
    Long id = Long.valueOf(result.path("id").asText());
    fixtures.add(id);
    return id;
  }

  private String subject(Long id) {
    return database.queryForObject(
        "SELECT identity_subject FROM users WHERE id = ?", String.class, id);
  }

  private String name() {
    return "kc_" + UUID.randomUUID().toString().replace("-", "");
  }

  private MockHttpServletRequestBuilder write(
      MockHttpServletRequestBuilder builder, String token, Object data) throws Exception {
    builder.cookie(csrf).header("X-XSRF-TOKEN", csrfToken);
    if (token != null) builder.header("Authorization", "Bearer " + token);
    if (data != null)
      builder.contentType("application/json").content(json.writeValueAsString(data));
    return builder;
  }

  private JsonNode body(MvcResult result) throws Exception {
    return json.readTree(result.getResponse().getContentAsString());
  }
}
