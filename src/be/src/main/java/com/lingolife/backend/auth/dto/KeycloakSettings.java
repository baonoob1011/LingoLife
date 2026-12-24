package com.lingolife.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "keycloak")
public record KeycloakSettings(
    @NotBlank String url,
    @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]+") String realm,
    @NotBlank String issuerUri,
    @NotBlank String audience,
    @NotBlank String clientId,
    @NotBlank String clientSecret,
    @NotBlank String frontendClientId,
    @Positive int connectTimeoutMillis,
    @Positive int readTimeoutMillis,
    @PositiveOrZero long tokenRefreshSkewSeconds) {
  @Override
  public String toString() {
    return "KeycloakSettings[redacted]";
  }
}
