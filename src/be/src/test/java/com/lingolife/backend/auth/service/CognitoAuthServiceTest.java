package com.lingolife.backend.auth.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.auth.config.AuthCookieProperties;
import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.security.AuthCookieManager;
import com.lingolife.backend.auth.service.impl.CognitoAuthServiceImpl;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.provisioning.service.PlayerProvisioningService;
import com.lingolife.backend.user.service.CurrentUserService;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminInitiateAuthRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminInitiateAuthResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthFlowType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthenticationResultType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GetTokensFromRefreshTokenRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GetTokensFromRefreshTokenResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GlobalSignOutRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.NotAuthorizedException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.RevokeTokenRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UnauthorizedException;

class CognitoAuthServiceTest {

  private static final String COOKIE_NAME = "lingolife_refresh";

  private final CognitoIdentityProviderClient cognito = mock(CognitoIdentityProviderClient.class);

  private final CognitoProperties properties =
      new CognitoProperties("ap-southeast-1", "pool", "client", "secret", "issuer", "jwk");

  private final AuthCookieManager cookieManager =
      new AuthCookieManager(
          new AuthCookieProperties(
              COOKIE_NAME, "/api/auth", ".lingolife.test", "Strict", true, 30));

  private final PlayerProvisioningService provisioningService =
      mock(PlayerProvisioningService.class);

  private final CurrentUserService currentUserService = mock(CurrentUserService.class);

  private final CognitoAuthServiceImpl service =
      new CognitoAuthServiceImpl(
          cognito, properties, cookieManager, provisioningService, currentUserService);

  @Test
  void loginAuthenticatesSetsHttpOnlyCookieAndIncludesSecretHash() {
    when(cognito.adminInitiateAuth(any(AdminInitiateAuthRequest.class)))
        .thenReturn(authResponse("access", "refresh"));

    var result = service.login(new LoginRequest("learner@example.com", "password123"));

    assertEquals("access", result.token().accessToken());
    String cookie = result.headers().getFirst(HttpHeaders.SET_COOKIE);
    assertNotNull(cookie);
    assertTrue(cookie.contains("HttpOnly"));
    assertTrue(cookie.contains("Max-Age=2592000"));
    assertTrue(cookie.contains("Path=/api/auth"));
    assertTrue(cookie.contains("Domain=.lingolife.test"));
    assertTrue(result.headers().getCacheControl().contains("no-store"));
    var captor = ArgumentCaptor.forClass(AdminInitiateAuthRequest.class);
    verify(cognito).adminInitiateAuth(captor.capture());
    assertEquals(AuthFlowType.ADMIN_USER_PASSWORD_AUTH, captor.getValue().authFlow());
    assertEquals("learner@example.com", captor.getValue().authParameters().get("USERNAME"));
    assertTrue(captor.getValue().authParameters().containsKey("SECRET_HASH"));
  }

  @Test
  void refreshRetainsExistingTokenWhenCognitoDoesNotRotateIt() {
    when(cognito.getTokensFromRefreshToken(any(GetTokensFromRefreshTokenRequest.class)))
        .thenReturn(refreshResponse("new-access", null));
    var request = new MockHttpServletRequest();
    request.setCookies(new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "old-refresh")));

    var result = service.refresh(request);

    assertEquals("new-access", result.token().accessToken());
    assertTrue(result.headers().getFirst(HttpHeaders.SET_COOKIE).contains("HttpOnly"));
    var captor = ArgumentCaptor.forClass(GetTokensFromRefreshTokenRequest.class);
    verify(cognito).getTokensFromRefreshToken(captor.capture());
    assertEquals("client", captor.getValue().clientId());
    assertEquals("secret", captor.getValue().clientSecret());
    assertEquals("old-refresh", captor.getValue().refreshToken());
    assertTrue(
        result
            .headers()
            .getFirst(HttpHeaders.SET_COOKIE)
            .contains(encodeCookie("learner@example.com", "old-refresh")));
  }

  @Test
  void refreshPersistsRotatedRefreshTokenFromCognito() {
    when(cognito.getTokensFromRefreshToken(any(GetTokensFromRefreshTokenRequest.class)))
        .thenReturn(refreshResponse("new-access", "rotated-refresh"));
    var request = new MockHttpServletRequest();
    request.setCookies(new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "old-refresh")));

    var result = service.refresh(request);

    assertEquals("new-access", result.token().accessToken());
    assertTrue(
        result
            .headers()
            .getFirst(HttpHeaders.SET_COOKIE)
            .contains(encodeCookie("learner@example.com", "rotated-refresh")));
  }

  @Test
  void refreshRejectsMalformedCookie() {
    var request = new MockHttpServletRequest();
    request.setCookies(new Cookie(COOKIE_NAME, "malformed"));

    assertThrows(AppException.class, () -> service.refresh(request));
  }

  @Test
  void loginPropagatesCognitoNotAuthorizedToGlobalHandler() {
    when(cognito.adminInitiateAuth(any(AdminInitiateAuthRequest.class)))
        .thenThrow(NotAuthorizedException.builder().message("denied").build());

    assertThrows(
        NotAuthorizedException.class,
        () -> service.login(new LoginRequest("learner@example.com", "wrong")));
  }

  @Test
  void logoutRevokesRefreshTokenSignsOutGloballyAndClearsCookie() {
    var request = new MockHttpServletRequest();
    request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer access");
    request.setCookies(new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "refresh")));

    HttpHeaders headers = service.logout(request);

    var revokeCaptor = ArgumentCaptor.forClass(RevokeTokenRequest.class);
    verify(cognito).revokeToken(revokeCaptor.capture());
    assertEquals("refresh", revokeCaptor.getValue().token());

    var signOutCaptor = ArgumentCaptor.forClass(GlobalSignOutRequest.class);
    verify(cognito).globalSignOut(signOutCaptor.capture());
    assertEquals("access", signOutCaptor.getValue().accessToken());
    assertTrue(headers.getFirst(HttpHeaders.SET_COOKIE).contains("Max-Age=0"));
    assertTrue(headers.getFirst(HttpHeaders.SET_COOKIE).contains("Path=/api/auth"));
    assertTrue(headers.getFirst(HttpHeaders.SET_COOKIE).contains("Domain=.lingolife.test"));
  }

  @Test
  void logoutSucceedsWhenRefreshTokenAlreadyRevokedAndAccessTokenExpired() {
    when(cognito.revokeToken(any(RevokeTokenRequest.class)))
        .thenThrow(UnauthorizedException.builder().message("revoked").build());
    when(cognito.globalSignOut(any(GlobalSignOutRequest.class)))
        .thenThrow(NotAuthorizedException.builder().message("Access Token has expired").build());
    var request = new MockHttpServletRequest();
    request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer expired-access");
    request.setCookies(new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "refresh")));

    HttpHeaders headers = service.logout(request);

    assertTrue(headers.getFirst(HttpHeaders.SET_COOKIE).contains("Max-Age=0"));
  }

  @Test
  void logoutFailsWithServiceUnavailableWhenCognitoCannotRevokeRefreshToken() {
    when(cognito.revokeToken(any(RevokeTokenRequest.class)))
        .thenThrow(SdkClientException.create("network timeout"));
    var request = new MockHttpServletRequest();
    request.setCookies(new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "refresh")));

    AppException ex = assertThrows(AppException.class, () -> service.logout(request));
    assertEquals(ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE, ex.getErrorCode());
  }

  @Test
  void cookiePropertiesRejectSameSiteNoneWithoutSecure() {
    assertThrows(
        IllegalArgumentException.class,
        () -> new AuthCookieProperties(COOKIE_NAME, "/api/auth", "", "None", false, 30));
  }

  private String encodeCookie(String username, String refreshToken) {
    return Base64.getUrlEncoder()
        .withoutPadding()
        .encodeToString((username + "\n" + refreshToken).getBytes(StandardCharsets.UTF_8));
  }

  private AdminInitiateAuthResponse authResponse(String access, String refresh) {
    return AdminInitiateAuthResponse.builder()
        .authenticationResult(
            AuthenticationResultType.builder()
                .accessToken(access)
                .refreshToken(refresh)
                .expiresIn(3600)
                .build())
        .build();
  }

  private GetTokensFromRefreshTokenResponse refreshResponse(String access, String refresh) {
    return GetTokensFromRefreshTokenResponse.builder()
        .authenticationResult(
            AuthenticationResultType.builder()
                .accessToken(access)
                .refreshToken(refresh)
                .expiresIn(3600)
                .build())
        .build();
  }
}
