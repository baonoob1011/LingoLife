package com.lingolife.backend.auth.security;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lingolife.backend.auth.config.AuthCookieProperties;
import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.auth.config.CorsProperties;
import com.lingolife.backend.auth.controller.CognitoAuthController;
import com.lingolife.backend.auth.service.CognitoAuthService;
import com.lingolife.backend.auth.service.impl.CognitoAuthServiceImpl;
import com.lingolife.backend.common.exception.GlobalExceptionHandler;
import com.lingolife.backend.provisioning.dto.response.PlayerBootstrapResponse;
import com.lingolife.backend.provisioning.service.PlayerProvisioningService;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.user.service.CurrentUserService;
import com.lingolife.backend.user.service.UserPermissionService;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;
import org.springframework.test.context.junit.jupiter.web.SpringJUnitWebConfig;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminInitiateAuthRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminInitiateAuthResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthenticationResultType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GetTokensFromRefreshTokenRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GetTokensFromRefreshTokenResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.NotAuthorizedException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.RevokeTokenRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.RevokeTokenResponse;
import tools.jackson.databind.json.JsonMapper;

/**
 * Integration tests exercising the full Spring Security filter chain for persistent authentication
 * sessions, cookie-based refresh, CSRF validation, and logout with expired access tokens.
 */
@SpringJUnitWebConfig(
    classes = {
      SecurityConfig.class,
      AuthSessionSecurityIntegrationTest.TestConfig.class,
    })
class AuthSessionSecurityIntegrationTest {

  private static final String COOKIE_NAME = "lingolife_refresh";

  private static final String ALLOWED_ORIGIN = "http://localhost:5173";

  @Autowired private WebApplicationContext context;

  @Autowired private CognitoIdentityProviderClient cognito;

  @Autowired private JwtDecoder jwtDecoder;

  @Autowired private CurrentUserService currentUserService;

  @Autowired private PlayerProvisioningService provisioningService;

  private MockMvc mvc;

  @BeforeEach
  void setUp() {
    reset(cognito, jwtDecoder, currentUserService, provisioningService);
    mvc =
        MockMvcBuilders.webAppContextSetup(context)
            .apply(SecurityMockMvcConfigurers.springSecurity())
            .build();
  }

  @Test
  void loginIssuesPersistentHttpOnlyCookieThroughSecurityFilterChain() throws Exception {
    when(cognito.adminInitiateAuth(any(AdminInitiateAuthRequest.class)))
        .thenReturn(authResponse("fresh-access-token", "persistent-refresh-token"));

    mvc.perform(
            post("/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"identifier\":\"learner@example.com\",\"password\":\"password123\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.accessToken").value("fresh-access-token"))
        .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("HttpOnly")))
        .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=2592000")))
        .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Path=/api/auth")));
  }

  @Test
  void refreshRejectsMissingCsrfHeaderAndDisallowedOrigin() throws Exception {
    Cookie refreshCookie =
        new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "valid-refresh"));

    mvc.perform(post("/auth/refresh").cookie(refreshCookie)).andExpect(status().isForbidden());

    mvc.perform(
            post("/auth/refresh")
                .cookie(refreshCookie)
                .header(CookieEndpointCsrfFilter.REQUESTED_WITH_HEADER, "XMLHttpRequest")
                .header("Origin", "https://evil.example.com"))
        .andExpect(status().isForbidden());
  }

  @Test
  void refreshSucceedsWithValidCookieAndIgnoresExpiredBearerToken() throws Exception {
    when(jwtDecoder.decode("expired-jwt")).thenThrow(new BadJwtException("Jwt expired"));
    when(cognito.getTokensFromRefreshToken(any(GetTokensFromRefreshTokenRequest.class)))
        .thenReturn(refreshResponse("renewed-access", null));

    Cookie refreshCookie =
        new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "valid-refresh"));

    mvc.perform(
            post("/auth/refresh")
                .cookie(refreshCookie)
                .header(HttpHeaders.AUTHORIZATION, "Bearer expired-jwt")
                .header(CookieEndpointCsrfFilter.REQUESTED_WITH_HEADER, "XMLHttpRequest")
                .header("Origin", ALLOWED_ORIGIN))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.accessToken").value("renewed-access"))
        .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=2592000")));
  }

  @Test
  void refreshReturns401WhenRefreshTokenExpiredOrRevokedInCognito() throws Exception {
    when(cognito.getTokensFromRefreshToken(any(GetTokensFromRefreshTokenRequest.class)))
        .thenThrow(
            NotAuthorizedException.builder().message("Refresh Token has been revoked").build());

    Cookie refreshCookie =
        new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "revoked-refresh"));

    mvc.perform(
            post("/auth/refresh")
                .cookie(refreshCookie)
                .header(CookieEndpointCsrfFilter.REQUESTED_WITH_HEADER, "XMLHttpRequest")
                .header("Origin", ALLOWED_ORIGIN))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void logoutSucceedsEvenWhenAccessTokenExpiredAndClearsCookie() throws Exception {
    when(jwtDecoder.decode("expired-jwt")).thenThrow(new BadJwtException("Jwt expired"));
    when(cognito.revokeToken(any(RevokeTokenRequest.class)))
        .thenReturn(RevokeTokenResponse.builder().build());

    Cookie refreshCookie =
        new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "active-refresh"));

    mvc.perform(
            post("/auth/logout")
                .cookie(refreshCookie)
                .header(HttpHeaders.AUTHORIZATION, "Bearer expired-jwt")
                .header(CookieEndpointCsrfFilter.REQUESTED_WITH_HEADER, "XMLHttpRequest")
                .header("Origin", ALLOWED_ORIGIN))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.message").value("Logged out"))
        .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Max-Age=0")))
        .andExpect(header().string(HttpHeaders.SET_COOKIE, containsString("Path=/api/auth")));
  }

  @Test
  void logoutReturns503AndDoesNotClearCookieWhenCognitoRevocationFails() throws Exception {
    when(cognito.revokeToken(any(RevokeTokenRequest.class)))
        .thenThrow(SdkClientException.create("Cognito unreachable"));

    Cookie refreshCookie =
        new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "active-refresh"));

    mvc.perform(
            post("/auth/logout")
                .cookie(refreshCookie)
                .header(CookieEndpointCsrfFilter.REQUESTED_WITH_HEADER, "XMLHttpRequest")
                .header("Origin", ALLOWED_ORIGIN))
        .andExpect(status().isServiceUnavailable())
        .andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE));
  }

  @Test
  void protectedMeEndpointRequiresValidJwtAndRejectsMissingOrInvalidToken() throws Exception {
    mvc.perform(get("/auth/me")).andExpect(status().isUnauthorized());

    Jwt validJwt =
        Jwt.withTokenValue("valid-jwt")
            .header("alg", "RS256")
            .subject("sub-123")
            .claim("email", "learner@example.com")
            .claim("name", "Learner")
            .issuedAt(Instant.now())
            .expiresAt(Instant.now().plusSeconds(3600))
            .build();
    when(jwtDecoder.decode("valid-jwt")).thenReturn(validJwt);
    when(currentUserService.requireCurrentJwt()).thenReturn(validJwt);
    when(provisioningService.provisionOrLoad("sub-123", "learner@example.com", "Learner"))
        .thenReturn(
            new PlayerBootstrapResponse(
                1L,
                "learner@example.com",
                "Learner",
                List.of("PLAYER"),
                List.of("WORLD_ENTER"),
                null,
                null,
                null));

    mvc.perform(get("/auth/me").header(HttpHeaders.AUTHORIZATION, "Bearer valid-jwt"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.email").value("learner@example.com"))
        .andExpect(header().string(HttpHeaders.SET_COOKIE, not(containsString("Max-Age="))));
  }

  private static String encodeCookie(String username, String refreshToken) {
    return Base64.getUrlEncoder()
        .withoutPadding()
        .encodeToString((username + "\n" + refreshToken).getBytes(StandardCharsets.UTF_8));
  }

  private static AdminInitiateAuthResponse authResponse(String access, String refresh) {
    return AdminInitiateAuthResponse.builder()
        .authenticationResult(
            AuthenticationResultType.builder()
                .accessToken(access)
                .refreshToken(refresh)
                .expiresIn(3600)
                .build())
        .build();
  }

  private static GetTokensFromRefreshTokenResponse refreshResponse(String access, String refresh) {
    return GetTokensFromRefreshTokenResponse.builder()
        .authenticationResult(
            AuthenticationResultType.builder()
                .accessToken(access)
                .refreshToken(refresh)
                .expiresIn(3600)
                .build())
        .build();
  }

  @Configuration
  @EnableWebMvc
  @EnableWebSecurity
  static class TestConfig {

    @Bean
    JsonMapper jsonMapper() {
      return JsonMapper.builder().build();
    }

    @Bean
    CorsProperties corsProperties() {
      return new CorsProperties(List.of(ALLOWED_ORIGIN));
    }

    @Bean
    AuthCookieProperties authCookieProperties() {
      return new AuthCookieProperties(COOKIE_NAME, "/api/auth", "", "Lax", false, 30);
    }

    @Bean
    CognitoProperties cognitoProperties() {
      return new CognitoProperties("ap-southeast-1", "pool", "client", "secret", "issuer", "jwk");
    }

    @Bean
    AuthCookieManager authCookieManager(AuthCookieProperties properties) {
      return new AuthCookieManager(properties);
    }

    @Bean
    CookieEndpointCsrfFilter cookieEndpointCsrfFilter(
        CorsProperties corsProperties, JsonMapper jsonMapper) {
      return new CookieEndpointCsrfFilter(corsProperties, jsonMapper);
    }

    @Bean
    CognitoIdentityProviderClient cognitoIdentityProviderClient() {
      return mock(CognitoIdentityProviderClient.class);
    }

    @Bean
    PlayerProvisioningService playerProvisioningService() {
      return mock(PlayerProvisioningService.class);
    }

    @Bean
    CurrentUserService currentUserService() {
      return mock(CurrentUserService.class);
    }

    @Bean
    UserRepository userRepository() {
      UserRepository repo = mock(UserRepository.class);
      when(repo.findByCognitoSub(any())).thenReturn(Optional.empty());
      return repo;
    }

    @Bean
    UserPermissionService userPermissionService() {
      UserPermissionService svc = mock(UserPermissionService.class);
      when(svc.findUserIdByCognitoSub(any())).thenReturn(Optional.empty());
      when(svc.getActiveRoleCodes(any())).thenReturn(List.of());
      when(svc.getEffectivePermissionCodes(any())).thenReturn(List.of());
      return svc;
    }

    @Bean
    @Primary
    JwtDecoder mockJwtDecoder() {
      return mock(JwtDecoder.class);
    }

    @Bean
    CognitoAuthService cognitoAuthService(
        CognitoIdentityProviderClient cognito,
        CognitoProperties properties,
        AuthCookieManager cookieManager,
        PlayerProvisioningService provisioningService,
        CurrentUserService currentUserService) {
      return new CognitoAuthServiceImpl(
          cognito, properties, cookieManager, provisioningService, currentUserService);
    }

    @Bean
    CognitoAuthController cognitoAuthController(CognitoAuthService authService) {
      return new CognitoAuthController(authService);
    }

    @Bean
    GlobalExceptionHandler globalExceptionHandler() {
      return new GlobalExceptionHandler();
    }
  }
}
