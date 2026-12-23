package com.lingolife.backend.auth.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.auth.dto.response.AuthError;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

@Component
public class AuthSecurityErrors implements AuthenticationEntryPoint, AccessDeniedHandler {
  private final ObjectMapper json;

  public AuthSecurityErrors(ObjectMapper json) {
    this.json = json;
  }

  @Override
  public void commence(
      HttpServletRequest request, HttpServletResponse response, AuthenticationException error)
      throws IOException {
    if (error instanceof OAuth2AuthenticationException oauth
        && "identity_provider_unavailable".equals(oauth.getError().getErrorCode())) {
      write(
          response,
          503,
          new AuthError("IDENTITY_PROVIDER_UNAVAILABLE", "Identity provider is unavailable"));
      return;
    }
    write(response, 401, new AuthError("UNAUTHORIZED", "Invalid credentials or session"));
  }

  @Override
  public void handle(
      HttpServletRequest request, HttpServletResponse response, AccessDeniedException error)
      throws IOException {
    write(response, 403, new AuthError("FORBIDDEN", "Request is not permitted"));
  }

  private void write(HttpServletResponse response, int status, AuthError error) throws IOException {
    response.setStatus(status);
    response.setContentType("application/json");
    response.setHeader("Cache-Control", "no-store");
    json.writeValue(response.getOutputStream(), error);
  }
}
