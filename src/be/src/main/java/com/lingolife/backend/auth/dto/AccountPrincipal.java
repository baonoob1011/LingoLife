package com.lingolife.backend.auth.dto;

import java.security.Principal;

public record AccountPrincipal(Long userId, String issuer, String subject, String sessionId)
    implements Principal {
  @Override
  public String getName() {
    return userId == null ? subject : userId.toString();
  }
}
