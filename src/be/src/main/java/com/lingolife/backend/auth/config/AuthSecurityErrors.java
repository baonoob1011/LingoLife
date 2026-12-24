package com.lingolife.backend.auth.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.common.enums.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class AuthSecurityErrors implements AuthenticationEntryPoint, AccessDeniedHandler {
  static final String IDENTITY_PROVIDER_UNAVAILABLE = "identity_provider_unavailable";
  private final ObjectMapper json;

  @Override
  public void commence(
      HttpServletRequest request, HttpServletResponse response, AuthenticationException error)
      throws IOException {
    if (error instanceof OAuth2AuthenticationException oauth
        && IDENTITY_PROVIDER_UNAVAILABLE.equals(oauth.getError().getErrorCode())) {
      write(response, ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE);
      return;
    }
    write(response, ErrorCode.UNAUTHORIZED);
  }

  @Override
  public void handle(
      HttpServletRequest request, HttpServletResponse response, AccessDeniedException error)
      throws IOException {
    write(response, ErrorCode.FORBIDDEN);
  }

  private void write(HttpServletResponse response, ErrorCode errorCode) throws IOException {
    ApiResponse<Void> body = ApiResponse.error(errorCode);
    response.setStatus(body.status());
    response.setContentType("application/json");
    response.setHeader("Cache-Control", "no-store");
    json.writeValue(response.getOutputStream(), body);
  }
}
