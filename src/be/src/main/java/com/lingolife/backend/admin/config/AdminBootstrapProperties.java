package com.lingolife.backend.admin.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.bootstrap.admin")
public record AdminBootstrapProperties(
    boolean enabled, String email, String password, String displayName) {

  public String resolvedDisplayName() {
    if (displayName == null || displayName.isBlank()) {
      return "System Admin";
    }
    return displayName.trim();
  }
}
