package com.lingolife.backend.auth.config;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "auth.cookie")
public record AuthCookieProperties(
    @NotBlank String name,
    @NotBlank String path,
    @NotBlank String sameSite,
    boolean secure,
    @Positive long refreshLifetimeDays) {}
