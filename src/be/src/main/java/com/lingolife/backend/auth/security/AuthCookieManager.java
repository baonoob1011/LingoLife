package com.lingolife.backend.auth.security;

import com.lingolife.backend.auth.config.AuthCookieProperties;
import com.lingolife.backend.common.exception.AppException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
import java.util.Base64;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/** Handles the persistent HttpOnly refresh cookie format and its security attributes. */
@Component
@RequiredArgsConstructor
public class AuthCookieManager {

  private static final Logger LOG = LoggerFactory.getLogger(AuthCookieManager.class);

  private static final String TOKEN_SEPARATOR = "\n";

  private final AuthCookieProperties cookieProperties;

  public Optional<RefreshCredentials> findRefreshCredentials(HttpServletRequest request) {
    Cookie[] cookies = request.getCookies();
    if (cookies == null) {
      return Optional.empty();
    }

    String encodedCookie =
        Arrays.stream(cookies)
            .filter(cookie -> cookieProperties.name().equals(cookie.getName()))
            .map(Cookie::getValue)
            .findFirst()
            .orElse(null);
    return decode(encodedCookie);
  }

  public RefreshCredentials requireRefreshCredentials(HttpServletRequest request) {
    return findRefreshCredentials(request).orElseThrow(AppException::unauthorized);
  }

  public ResponseCookie createRefreshCookie(String username, String refreshToken) {
    String encodedValue =
        Base64.getUrlEncoder()
            .withoutPadding()
            .encodeToString(
                (username + TOKEN_SEPARATOR + refreshToken).getBytes(StandardCharsets.UTF_8));
    return buildCookie(encodedValue, Duration.ofDays(cookieProperties.refreshLifetimeDays()));
  }

  public ResponseCookie clearRefreshCookie() {
    return buildCookie("", Duration.ZERO);
  }

  private Optional<RefreshCredentials> decode(String encodedCookie) {
    if (encodedCookie == null || encodedCookie.isBlank()) {
      return Optional.empty();
    }

    try {
      String decoded =
          new String(Base64.getUrlDecoder().decode(encodedCookie), StandardCharsets.UTF_8);
      String[] parts = decoded.split(TOKEN_SEPARATOR, 2);
      if (parts.length != 2 || parts[0].isBlank() || parts[1].isBlank()) {
        return Optional.empty();
      }
      return Optional.of(new RefreshCredentials(parts[0], parts[1]));
    } catch (IllegalArgumentException invalidCookie) {
      LOG.debug("Ignoring malformed refresh cookie: {}", invalidCookie.getMessage());
      return Optional.empty();
    }
  }

  private ResponseCookie buildCookie(String value, Duration maxAge) {
    ResponseCookie.ResponseCookieBuilder builder =
        ResponseCookie.from(cookieProperties.name(), value)
            .httpOnly(true)
            .secure(cookieProperties.secure())
            .sameSite(cookieProperties.sameSite())
            .path(cookieProperties.path())
            .maxAge(maxAge);
    if (cookieProperties.domain() != null && !cookieProperties.domain().isBlank()) {
      builder.domain(cookieProperties.domain().trim());
    }
    return builder.build();
  }

  public record RefreshCredentials(String username, String refreshToken) {}
}
