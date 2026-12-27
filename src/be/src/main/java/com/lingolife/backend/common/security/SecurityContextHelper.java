package com.lingolife.backend.common.security;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

@Component
public class SecurityContextHelper {

  public Jwt requireJwt() {
    Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
    if (authentication == null
        || !authentication.isAuthenticated()
        || !(authentication.getPrincipal() instanceof Jwt jwt)) {
      throw new AppException(ErrorCode.UNAUTHORIZED);
    }
    return jwt;
  }

  public String requireSubject() {
    String subject = requireJwt().getSubject();
    if (subject == null || subject.isBlank()) {
      throw new AppException(ErrorCode.UNAUTHORIZED);
    }
    return subject;
  }

  public String getClaim(String claimName) {
    return requireJwt().getClaimAsString(claimName);
  }
}
