package com.lingolife.backend.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "cognito")
public record CognitoProperties(
    String region,
    String userPoolId,
    String clientId,
    String clientSecret,
    String issuer,
    String jwkSetUri) {}
