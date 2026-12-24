package com.lingolife.backend.auth.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "auth.bootstrap-admin")
public record AdminBootstrapProperties(
    String email, String username, String password, String displayName) {
  @Override
  public String toString() {
    return "AdminBootstrapProperties[redacted]";
  }
}
