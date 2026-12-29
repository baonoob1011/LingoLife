package com.lingolife.backend.auth.security;

import com.lingolife.backend.auth.config.CorsProperties;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.common.enums.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

/**
 * CSRF protection for cookie-authenticated auth endpoints ({@code /auth/refresh}, {@code
 * /auth/logout}). Enforces a non-simple custom header ({@code X-Requested-With}) and validates
 * {@code Origin}/{@code Referer} against the configured allowed origins when present.
 */
@Component
@RequiredArgsConstructor
public class CookieEndpointCsrfFilter extends OncePerRequestFilter {

  public static final String REQUESTED_WITH_HEADER = "X-Requested-With";

  private static final Set<String> COOKIE_PROTECTED_PATHS = Set.of("/auth/refresh", "/auth/logout");

  private final CorsProperties corsProperties;

  private final JsonMapper jsonMapper;

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    if (!HttpMethod.POST.matches(request.getMethod())) {
      return true;
    }
    return !COOKIE_PROTECTED_PATHS.contains(resolveApplicationPath(request));
  }

  public static String resolveApplicationPath(HttpServletRequest request) {
    String servletPath = request.getServletPath();
    if (servletPath != null && !servletPath.isEmpty()) {
      return servletPath;
    }
    String uri = request.getRequestURI();
    if (uri == null) {
      return "";
    }
    String contextPath = request.getContextPath();
    if (contextPath != null && !contextPath.isEmpty() && uri.startsWith(contextPath)) {
      return uri.substring(contextPath.length());
    }
    return uri;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
      throws ServletException, IOException {
    String requestedWith = request.getHeader(REQUESTED_WITH_HEADER);
    if (requestedWith == null || requestedWith.isBlank()) {
      rejectCsrf(response, "Missing required CSRF header");
      return;
    }

    String origin = request.getHeader("Origin");
    String referer = request.getHeader("Referer");
    List<String> allowedOrigins = corsProperties.resolvedAllowedOrigins();

    if (origin != null && !origin.isBlank() && !isAllowedOrigin(origin, allowedOrigins)) {
      rejectCsrf(response, "Request origin is not permitted");
      return;
    }

    if ((origin == null || origin.isBlank())
        && referer != null
        && !referer.isBlank()
        && !isAllowedReferer(referer, allowedOrigins)) {
      rejectCsrf(response, "Request referer is not permitted");
      return;
    }

    filterChain.doFilter(request, response);
  }

  private boolean isAllowedOrigin(String origin, List<String> allowedOrigins) {
    String normalized = origin.trim();
    return allowedOrigins.stream().anyMatch(allowed -> allowed.equalsIgnoreCase(normalized));
  }

  private boolean isAllowedReferer(String referer, List<String> allowedOrigins) {
    try {
      URI uri = URI.create(referer.trim());
      if (uri.getScheme() == null || uri.getHost() == null) {
        return false;
      }
      String origin =
          uri.getPort() > 0
              ? uri.getScheme() + "://" + uri.getHost() + ":" + uri.getPort()
              : uri.getScheme() + "://" + uri.getHost();
      return isAllowedOrigin(origin, allowedOrigins);
    } catch (IllegalArgumentException ex) {
      return false;
    }
  }

  private void rejectCsrf(HttpServletResponse response, String message) throws IOException {
    response.setStatus(ErrorCode.FORBIDDEN.getStatus().value());
    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
    jsonMapper.writeValue(
        response.getWriter(), ApiResponse.<Void>error(ErrorCode.FORBIDDEN, message));
  }
}
