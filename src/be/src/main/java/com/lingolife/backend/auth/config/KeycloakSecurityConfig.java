package com.lingolife.backend.auth.config;

import com.lingolife.backend.auth.dto.KeycloakSettings;
import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

@Configuration
@ConditionalOnProperty(name = "auth.provider", havingValue = "keycloak")
@EnableConfigurationProperties(KeycloakSettings.class)
public class KeycloakSecurityConfig {
  @Bean
  JwtDecoder keycloakJwtDecoder(KeycloakSettings settings) {
    var decoder =
        NimbusJwtDecoder.withJwkSetUri(settings.issuerUri() + "/protocol/openid-connect/certs")
            .build();
    decoder.setJwtValidator(
        new DelegatingOAuth2TokenValidator<>(
            JwtValidators.createDefaultWithIssuer(settings.issuerUri()),
            new JwtClaimValidator<List<String>>(
                "aud", values -> values != null && values.contains(settings.audience())),
            new JwtClaimValidator<Object>("exp", value -> value != null)));
    return decoder;
  }
}
