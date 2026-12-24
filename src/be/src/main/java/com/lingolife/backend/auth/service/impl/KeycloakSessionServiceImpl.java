package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.dto.AccountPrincipal;
import com.lingolife.backend.auth.dto.KeycloakSettings;
import com.lingolife.backend.auth.infrastructure.KeycloakClient;
import com.lingolife.backend.auth.service.KeycloakSessionService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnProperty(name = "auth.provider", havingValue = "keycloak")
@RequiredArgsConstructor
public class KeycloakSessionServiceImpl implements KeycloakSessionService {
  private final KeycloakClient keycloak;
  private final KeycloakSettings settings;

  @Override
  public Map<String, String> configuration() {
    return Map.of(
        "issuer",
        settings.issuerUri(),
        "clientId",
        settings.frontendClientId(),
        "audience",
        settings.audience(),
        "authorizationUrl",
        settings.issuerUri() + "/protocol/openid-connect/auth",
        "tokenUrl",
        settings.issuerUri() + "/protocol/openid-connect/token",
        "logoutUrl",
        settings.issuerUri() + "/protocol/openid-connect/logout");
  }

  @Override
  public void logout(AccountPrincipal principal) {
    keycloak.logoutSession(principal.sessionId());
  }
}
