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
import com.lingolife.backend.common.exception.AppException;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminInitiateAuthRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminInitiateAuthResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthFlowType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthenticationResultType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GlobalSignOutRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.NotAuthorizedException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.RevokeTokenRequest;

class CognitoAuthServiceTest {

  private static final String COOKIE_NAME = "lingolife_refresh";

  private final CognitoIdentityProviderClient cognito = mock(CognitoIdentityProviderClient.class);
  private final CognitoProperties properties =
      new CognitoProperties("ap-southeast-1", "pool", "client", "secret", "issuer", "jwk");
  private final AuthCookieManager cookieManager =
      new AuthCookieManager(new AuthCookieProperties(COOKIE_NAME, "/api/auth", "Strict", true, 30));
  private final CognitoAuthServiceImpl service =
      new CognitoAuthServiceImpl(cognito, properties, cookieManager);

  @Test
  void loginAuthenticatesSetsHttpOnlyCookieAndIncludesSecretHash() {
    when(cognito.adminInitiateAuth(any(AdminInitiateAuthRequest.class)))
        .thenReturn(authResponse("access", "refresh"));
    var response = new MockHttpServletResponse();

    var token = service.login(new LoginRequest("learner@example.com", "password123"), response);

    assertEquals("access", token.accessToken());
    assertNotNull(response.getHeader(HttpHeaders.SET_COOKIE));
    assertTrue(response.getHeader(HttpHeaders.SET_COOKIE).contains("HttpOnly"));
    assertTrue(response.getHeader(HttpHeaders.CACHE_CONTROL).contains("no-store"));
    var captor = ArgumentCaptor.forClass(AdminInitiateAuthRequest.class);
    verify(cognito).adminInitiateAuth(captor.capture());
    assertEquals(AuthFlowType.ADMIN_USER_PASSWORD_AUTH, captor.getValue().authFlow());
    assertEquals("learner@example.com", captor.getValue().authParameters().get("USERNAME"));
    assertTrue(captor.getValue().authParameters().containsKey("SECRET_HASH"));
  }

  @Test
  void refreshRetainsExistingTokenWhenCognitoDoesNotRotateIt() {
    when(cognito.adminInitiateAuth(any(AdminInitiateAuthRequest.class)))
        .thenReturn(authResponse("new-access", null));
    var request = new MockHttpServletRequest();
    request.setCookies(new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "old-refresh")));
    var response = new MockHttpServletResponse();

    var token = service.refresh(request, response);

    assertEquals("new-access", token.accessToken());
    assertTrue(response.getHeader(HttpHeaders.SET_COOKIE).contains("HttpOnly"));
    var captor = ArgumentCaptor.forClass(AdminInitiateAuthRequest.class);
    verify(cognito).adminInitiateAuth(captor.capture());
    assertEquals(AuthFlowType.REFRESH_TOKEN_AUTH, captor.getValue().authFlow());
  }

  @Test
  void refreshRejectsMalformedCookie() {
    var request = new MockHttpServletRequest();
    request.setCookies(new Cookie(COOKIE_NAME, "malformed"));
    var response = new MockHttpServletResponse();

    assertThrows(AppException.class, () -> service.refresh(request, response));
  }

  @Test
  void loginRejectsInvalidCredentials() {
    when(cognito.adminInitiateAuth(any(AdminInitiateAuthRequest.class)))
        .thenThrow(NotAuthorizedException.builder().message("denied").build());

    assertThrows(
        AppException.class,
        () ->
            service.login(
                new LoginRequest("learner@example.com", "wrong"), new MockHttpServletResponse()));
  }

  @Test
  void logoutRevokesRefreshTokenSignsOutGloballyAndClearsCookie() {
    var request = new MockHttpServletRequest();
    request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer access");
    request.setCookies(new Cookie(COOKIE_NAME, encodeCookie("learner@example.com", "refresh")));
    var response = new MockHttpServletResponse();

    service.logout(request, response);

    var revokeCaptor = ArgumentCaptor.forClass(RevokeTokenRequest.class);
    verify(cognito).revokeToken(revokeCaptor.capture());
    assertEquals("refresh", revokeCaptor.getValue().token());

    var signOutCaptor = ArgumentCaptor.forClass(GlobalSignOutRequest.class);
    verify(cognito).globalSignOut(signOutCaptor.capture());
    assertEquals("access", signOutCaptor.getValue().accessToken());
    assertTrue(response.getHeader(HttpHeaders.SET_COOKIE).contains("Max-Age=0"));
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
}
