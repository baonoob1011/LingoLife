package com.lingolife.backend.auth;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.time.Instant;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** Real HTTP boundary and signed OIDC fixtures; never connects to a deployment realm. */
final class KeycloakTestServer {
  final ObjectMapper json = new ObjectMapper();
  final Map<String, ObjectNode> users = new ConcurrentHashMap<>();
  final Map<String, String> sessions = new ConcurrentHashMap<>();
  final RSAKey key;
  final HttpServer server;
  boolean unavailable;
  boolean rejectUpdates;
  boolean rejectEmail;
  final java.util.List<String> verificationEmails = new java.util.ArrayList<>();

  KeycloakTestServer() {
    try {
      key = new RSAKeyGenerator(2048).keyID("test-key").generate();
      server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
      server.createContext("/", this::handle);
      server.start();
    } catch (IOException | JOSEException failure) {
      throw new IllegalStateException(failure);
    }
  }

  String url() {
    return "http://127.0.0.1:" + server.getAddress().getPort();
  }

  String issuer() {
    return url() + "/realms/lingolife";
  }

  void reset() {
    unavailable = false;
    rejectUpdates = false;
    rejectEmail = false;
    verificationEmails.clear();
    users.clear();
    sessions.clear();
  }

  String addUser(String username) {
    String id = UUID.randomUUID().toString();
    ObjectNode user = json.createObjectNode();
    user.put("id", id)
        .put("username", username)
        .put("email", username + "@example.com")
        .put("firstName", "Test")
        .put("lastName", "Person")
        .put("enabled", true)
        .put("emailVerified", true);
    users.put(id, user);
    return id;
  }

  String token(String subject) throws JOSEException {
    return token(subject, "lingolife-api", "Bearer", 300);
  }

  String token(String subject, String audience, String type, long lifetime) throws JOSEException {
    String sid = UUID.randomUUID().toString();
    sessions.put(sid, subject);
    SignedJWT token =
        new SignedJWT(
            new JWSHeader.Builder(JWSAlgorithm.RS256)
                .keyID(key.getKeyID())
                .type(JOSEObjectType.JWT)
                .build(),
            new JWTClaimsSet.Builder()
                .issuer(issuer())
                .subject(subject)
                .audience(audience)
                .issueTime(Date.from(Instant.now()))
                .expirationTime(Date.from(Instant.now().plusSeconds(lifetime)))
                .claim("sid", sid)
                .claim("typ", type)
                .claim("realm_access", Map.of("roles", java.util.List.of("ADMIN")))
                .build());
    token.sign(new RSASSASigner(key));
    return token.serialize();
  }

  private void handle(HttpExchange exchange) throws IOException {
    String path = exchange.getRequestURI().getPath();
    String method = exchange.getRequestMethod();
    if (unavailable) {
      send(exchange, 503, "{}");
      return;
    }
    if (path.endsWith("/certs")) {
      send(exchange, 200, new JWKSet(key.toPublicJWK()).toString());
      return;
    }
    if (path.endsWith("/token") || path.endsWith("/introspect")) {
      String expected =
          "Basic "
              + java.util.Base64.getEncoder()
                  .encodeToString(
                      "lingolife-api:test-client-secret".getBytes(StandardCharsets.UTF_8));
      if (!expected.equals(exchange.getRequestHeaders().getFirst("Authorization"))) {
        send(exchange, 401, "{}");
        return;
      }
      if (path.endsWith("/token")) {
        Map<String, String> requested =
            form(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
        if (!"kc-admin-api".equals(requested.get("scope"))) {
          send(exchange, 400, "{}");
          return;
        }
        send(exchange, 200, "{\"access_token\":\"service-access\",\"expires_in\":300}");
        return;
      }
      Map<String, String> form =
          form(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
      try {
        var claims = SignedJWT.parse(form.get("token")).getJWTClaimsSet();
        String subject = claims.getSubject();
        boolean active =
            users.containsKey(subject)
                && users.get(subject).path("enabled").asBoolean()
                && subject.equals(sessions.get(claims.getStringClaim("sid")));
        send(
            exchange,
            200,
            json.createObjectNode().put("active", active).put("sub", subject).toString());
      } catch (ParseException failure) {
        send(exchange, 200, "{\"active\":false}");
      }
      return;
    }
    if (!"Bearer service-access".equals(exchange.getRequestHeaders().getFirst("Authorization"))) {
      send(exchange, 401, "{}");
      return;
    }
    String prefix = "/admin/realms/lingolife/users";
    if (path.equals(prefix) && method.equals("POST")) {
      ObjectNode payload = (ObjectNode) json.readTree(exchange.getRequestBody());
      if (conflicts(payload, null)) {
        send(exchange, 409, "{}");
        return;
      }
      String id = UUID.randomUUID().toString();
      payload.remove("credentials");
      payload.put("id", id);
      users.put(id, payload);
      exchange.getResponseHeaders().set("Location", url() + prefix + "/" + id);
      send(exchange, 201, "{}");
      return;
    }
    if (path.startsWith(prefix + "/")) {
      String[] parts = path.substring(prefix.length() + 1).split("/");
      String id = parts[0];
      if (!users.containsKey(id)) {
        send(exchange, 404, "{}");
        return;
      }
      if (parts.length == 2 && parts[1].equals("send-verify-email") && method.equals("PUT")) {
        if (rejectEmail) {
          send(exchange, 500, "{}");
        } else if (!users.get(id).path("enabled").asBoolean()) {
          send(exchange, 400, "{}");
        } else {
          verificationEmails.add(id);
          send(exchange, 204, "");
        }
        return;
      }
      if (parts.length == 2 && parts[1].equals("logout")) {
        sessions.entrySet().removeIf(entry -> entry.getValue().equals(id));
        send(exchange, 204, "");
        return;
      }
      switch (method) {
        case "GET" -> send(exchange, 200, users.get(id).toString());
        case "DELETE" -> {
          users.remove(id);
          send(exchange, 204, "");
        }
        case "PUT" -> {
          ObjectNode payload = (ObjectNode) json.readTree(exchange.getRequestBody());
          if (rejectUpdates) {
            send(exchange, 503, "{}");
          } else if (conflicts(payload, id)) {
            send(exchange, 409, "{}");
          } else {
            payload.put("id", id);
            users.put(id, payload);
            send(exchange, 204, "");
          }
        }
        default -> send(exchange, 405, "{}");
      }
      return;
    }
    String sessionPrefix = "/admin/realms/lingolife/sessions/";
    if (path.startsWith(sessionPrefix) && method.equals("DELETE")) {
      sessions.remove(path.substring(sessionPrefix.length()));
      send(exchange, 204, "");
      return;
    }
    send(exchange, 404, "{}");
  }

  private boolean conflicts(JsonNode payload, String except) {
    return users.entrySet().stream()
        .anyMatch(
            entry ->
                !entry.getKey().equals(except)
                    && (entry
                            .getValue()
                            .path("username")
                            .asText()
                            .equalsIgnoreCase(payload.path("username").asText())
                        || entry
                            .getValue()
                            .path("email")
                            .asText()
                            .equalsIgnoreCase(payload.path("email").asText())));
  }

  private Map<String, String> form(String value) {
    Map<String, String> result = new HashMap<>();
    for (String pair : value.split("&")) {
      String[] fields = pair.split("=", 2);
      if (fields.length == 2)
        result.put(
            URLDecoder.decode(fields[0], StandardCharsets.UTF_8),
            URLDecoder.decode(fields[1], StandardCharsets.UTF_8));
    }
    return result;
  }

  private void send(HttpExchange exchange, int status, String value) throws IOException {
    byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
    exchange.getResponseHeaders().set("Content-Type", "application/json");
    exchange.sendResponseHeaders(status, status == 204 ? -1 : bytes.length);
    if (status != 204) exchange.getResponseBody().write(bytes);
    exchange.close();
  }
}
