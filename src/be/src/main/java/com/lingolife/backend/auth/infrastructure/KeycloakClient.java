package com.lingolife.backend.auth.infrastructure;

import com.fasterxml.jackson.databind.JsonNode;
import com.lingolife.backend.auth.dto.KeycloakSettings;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.exception.AuthException;
import java.net.URI;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

@Component
@ConditionalOnProperty(name = "auth.provider", havingValue = "keycloak")
public class KeycloakClient {
  private static final Logger LOGGER = LoggerFactory.getLogger(KeycloakClient.class);
  private final KeycloakSettings settings;
  private final RestClient client;
  private String serviceToken;
  private Instant serviceExpiry = Instant.EPOCH;

  public KeycloakClient(KeycloakSettings settings) {
    this.settings = settings;
    URI base = URI.create(settings.url());
    if (!("http".equals(base.getScheme()) || "https".equals(base.getScheme()))
        || base.getHost() == null
        || base.getUserInfo() != null
        || base.getQuery() != null
        || base.getFragment() != null) {
      throw new IllegalArgumentException("Invalid KEYCLOAK_URL");
    }
    String expectedIssuer = settings.url().replaceAll("/+$", "") + "/realms/" + settings.realm();
    if (!expectedIssuer.equals(settings.issuerUri())) {
      throw new IllegalArgumentException("Keycloak issuer must match the configured URL and realm");
    }
    var factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(3000);
    factory.setReadTimeout(5000);
    client = RestClient.builder().baseUrl(settings.url()).requestFactory(factory).build();
  }

  public String issuer() {
    return settings.issuerUri();
  }

  private synchronized String serviceToken() {
    if (serviceToken != null && serviceExpiry.isAfter(Instant.now().plusSeconds(10))) {
      return serviceToken;
    }
    var form = new LinkedMultiValueMap<String, String>();
    form.add("grant_type", "client_credentials");
    form.add("scope", "kc-admin-api");
    try {
      JsonNode result =
          client
              .post()
              .uri("/realms/{realm}/protocol/openid-connect/token", settings.realm())
              .headers(h -> h.setBasicAuth(settings.clientId(), settings.clientSecret()))
              .contentType(MediaType.APPLICATION_FORM_URLENCODED)
              .body(form)
              .retrieve()
              .body(JsonNode.class);
      if (result == null
          || result.path("access_token").asText().isBlank()
          || result.path("expires_in").asLong() <= 0) {
        throw unavailable();
      }
      serviceToken = result.path("access_token").asText();
      serviceExpiry = Instant.now().plusSeconds(result.path("expires_in").asLong());
      return serviceToken;
    } catch (RestClientException failure) {
      throw unavailable();
    }
  }

  public void requireActiveToken(String token, String subject) {
    var form = new LinkedMultiValueMap<String, String>();
    form.add("token", token);
    form.add("token_type_hint", "access_token");
    try {
      JsonNode result =
          client
              .post()
              .uri("/realms/{realm}/protocol/openid-connect/token/introspect", settings.realm())
              .headers(h -> h.setBasicAuth(settings.clientId(), settings.clientSecret()))
              .contentType(MediaType.APPLICATION_FORM_URLENCODED)
              .body(form)
              .retrieve()
              .body(JsonNode.class);
      if (result == null
          || !result.path("active").asBoolean()
          || !subject.equals(result.path("sub").asText())) {
        throw AuthException.unauthorized();
      }
    } catch (RestClientException failure) {
      throw unavailable();
    }
  }

  public String createUser(RegisterRequest request) {
    int split = request.displayName().strip().lastIndexOf(' ');
    String first =
        split > 0
            ? request.displayName().strip().substring(0, split)
            : request.displayName().strip();
    String last = split > 0 ? request.displayName().strip().substring(split + 1) : "";
    var payload =
        Map.of(
            "username",
            request.username(),
            "email",
            request.email().strip(),
            "firstName",
            first,
            "lastName",
            last,
            "enabled",
            false,
            "emailVerified",
            false,
            "requiredActions",
            List.of("VERIFY_EMAIL"),
            "credentials",
            List.of(Map.of("type", "password", "value", request.password(), "temporary", false)));
    try {
      var response =
          client
              .post()
              .uri("/admin/realms/{realm}/users", settings.realm())
              .headers(h -> h.setBearerAuth(serviceToken()))
              .contentType(MediaType.APPLICATION_JSON)
              .body(payload)
              .retrieve()
              .toBodilessEntity();
      URI location = response.getHeaders().getLocation();
      if (location == null) {
        throw unavailable();
      }
      String subject = location.getPath().substring(location.getPath().lastIndexOf('/') + 1);
      if (!subject.matches("[A-Za-z0-9:_-]{1,255}")) {
        throw unavailable();
      }
      return subject;
    } catch (RestClientResponseException failure) {
      throw translate(failure);
    } catch (RestClientException failure) {
      throw unavailable();
    }
  }

  public void sendVerificationEmail(String subject) {
    try {
      client
          .put()
          .uri("/admin/realms/{realm}/users/{id}/send-verify-email", settings.realm(), subject)
          .headers(h -> h.setBearerAuth(serviceToken()))
          .retrieve()
          .toBodilessEntity();
    } catch (RestClientException failure) {
      throw new AuthException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "EMAIL_VERIFICATION_SEND_FAILED",
          "Could not send the verification email; check Keycloak SMTP and client permissions");
    }
  }

  public JsonNode user(String subject) {
    try {
      JsonNode result =
          client
              .get()
              .uri("/admin/realms/{realm}/users/{id}", settings.realm(), subject)
              .headers(h -> h.setBearerAuth(serviceToken()))
              .retrieve()
              .body(JsonNode.class);
      if (result == null || !subject.equals(result.path("id").asText())) {
        throw unavailable();
      }
      return result;
    } catch (RestClientResponseException failure) {
      throw translate(failure);
    } catch (RestClientException failure) {
      throw unavailable();
    }
  }

  public void setEnabled(String subject, boolean enabled) {
    JsonNode previous = user(subject);
    Map<String, Object> payload = profile(previous);
    payload.put("enabled", enabled);
    update(subject, payload);
    if (!enabled) {
      logoutAll(subject);
    }
  }

  public void rename(String subject, String username) {
    JsonNode previous = user(subject);
    if (username.equals(previous.path("username").asText())) {
      return;
    }
    Map<String, Object> payload = profile(previous);
    payload.put("username", username);
    update(subject, payload);
  }

  private Map<String, Object> profile(JsonNode user) {
    var payload = new LinkedHashMap<String, Object>();
    for (String field :
        List.of(
            "username",
            "email",
            "firstName",
            "lastName",
            "enabled",
            "emailVerified",
            "attributes",
            "requiredActions")) {
      if (user.has(field)) {
        payload.put(field, user.get(field));
      }
    }
    return payload;
  }

  private void update(String subject, Map<String, Object> payload) {
    try {
      client
          .put()
          .uri("/admin/realms/{realm}/users/{id}", settings.realm(), subject)
          .headers(h -> h.setBearerAuth(serviceToken()))
          .contentType(MediaType.APPLICATION_JSON)
          .body(payload)
          .retrieve()
          .toBodilessEntity();
    } catch (RestClientResponseException failure) {
      throw translate(failure);
    } catch (RestClientException failure) {
      throw unavailable();
    }
  }

  public void logoutAll(String subject) {
    try {
      client
          .post()
          .uri("/admin/realms/{realm}/users/{id}/logout", settings.realm(), subject)
          .headers(h -> h.setBearerAuth(serviceToken()))
          .retrieve()
          .toBodilessEntity();
    } catch (RestClientException failure) {
      throw unavailable();
    }
  }

  public void logoutSession(String sessionId) {
    try {
      client
          .delete()
          .uri("/admin/realms/{realm}/sessions/{id}", settings.realm(), sessionId)
          .headers(h -> h.setBearerAuth(serviceToken()))
          .retrieve()
          .toBodilessEntity();
    } catch (RestClientResponseException failure) {
      if (failure.getStatusCode().value() != 404) {
        throw unavailable();
      }
    } catch (RestClientException failure) {
      throw unavailable();
    }
  }

  public void deleteCreatedUser(String subject) {
    try {
      client
          .delete()
          .uri("/admin/realms/{realm}/users/{id}", settings.realm(), subject)
          .headers(h -> h.setBearerAuth(serviceToken()))
          .retrieve()
          .toBodilessEntity();
    } catch (RestClientResponseException failure) {
      if (failure.getStatusCode().value() != 404) {
        throw unavailable();
      }
    } catch (RestClientException failure) {
      throw unavailable();
    }
  }

  public void cleanupCreatedUserOnRollback(String subject) {
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCompletion(int status) {
            if (status != STATUS_ROLLED_BACK) {
              return;
            }
            try {
              deleteCreatedUser(subject);
            } catch (AuthException failure) {
              LOGGER.error("Keycloak user cleanup requires reconciliation for subject {}", subject);
            }
          }
        });
  }

  public void restoreUsernameOnRollback(String subject, String username) {
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCompletion(int status) {
            if (status != STATUS_ROLLED_BACK) {
              return;
            }
            try {
              rename(subject, username);
            } catch (AuthException failure) {
              LOGGER.error("Keycloak profile requires reconciliation for subject {}", subject);
            }
          }
        });
  }

  private AuthException translate(RestClientResponseException failure) {
    return switch (failure.getStatusCode().value()) {
      case 409 ->
          new AuthException(
              HttpStatus.CONFLICT, "ACCOUNT_EXISTS", "Email or username is already registered");
      case 400 ->
          new AuthException(
              HttpStatus.BAD_REQUEST,
              "IDENTITY_REQUEST_REJECTED",
              "Keycloak rejected the account fields; check realm user-profile settings");
      default -> unavailable();
    };
  }

  private AuthException unavailable() {
    return new AuthException(
        HttpStatus.SERVICE_UNAVAILABLE,
        "IDENTITY_PROVIDER_UNAVAILABLE",
        "Identity provider is unavailable or its client permissions are not configured");
  }
}
