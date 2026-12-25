package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.response.AuthSessionResponse;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import com.lingolife.backend.auth.security.AuthCookieManager;
import com.lingolife.backend.auth.security.AuthCookieManager.RefreshCredentials;
import com.lingolife.backend.auth.security.CognitoSecretHash;
import com.lingolife.backend.auth.service.CognitoAuthService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.HashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminInitiateAuthRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthFlowType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthenticationResultType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GlobalSignOutRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.NotAuthorizedException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.RevokeTokenRequest;

@Service
@RequiredArgsConstructor
public class CognitoAuthServiceImpl implements CognitoAuthService {

  private static final String BEARER = "Bearer";
  private static final String BEARER_PREFIX = "Bearer ";

  private final CognitoIdentityProviderClient cognito;
  private final CognitoProperties properties;
  private final AuthCookieManager cookieManager;

  @Override
  public AuthSessionResponse login(LoginRequest request) {
    String username = request.identifier().trim();
    Map<String, String> params = new HashMap<>();
    params.put("USERNAME", username);
    params.put("PASSWORD", request.password());
    addSecretHash(params, username);

    AuthenticationResultType result = authenticate(AuthFlowType.ADMIN_USER_PASSWORD_AUTH, params);
    if (result.refreshToken() == null || result.refreshToken().isBlank()) {
      throw new AppException(ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE);
    }
    return new AuthSessionResponse(
        toTokenResponse(result), buildCookieHeaders(username, result.refreshToken()));
  }

  @Override
  public AuthSessionResponse refresh(HttpServletRequest request) {
    RefreshCredentials credentials = cookieManager.requireRefreshCredentials(request);
    Map<String, String> params = new HashMap<>();
    params.put("REFRESH_TOKEN", credentials.refreshToken());
    addSecretHash(params, credentials.username());

    AuthenticationResultType result = authenticate(AuthFlowType.REFRESH_TOKEN_AUTH, params);
    String nextRefresh =
        result.refreshToken() == null || result.refreshToken().isBlank()
            ? credentials.refreshToken()
            : result.refreshToken();
    return new AuthSessionResponse(
        toTokenResponse(result), buildCookieHeaders(credentials.username(), nextRefresh));
  }

  @Override
  public HttpHeaders logout(HttpServletRequest request) {
    String accessToken = extractBearerToken(request.getHeader(HttpHeaders.AUTHORIZATION));
    String refreshToken =
        cookieManager
            .findRefreshCredentials(request)
            .map(RefreshCredentials::refreshToken)
            .orElse(null);

    revokeRefreshToken(refreshToken);
    globalSignOut(accessToken);

    HttpHeaders headers = new HttpHeaders();
    headers.setCacheControl(CacheControl.noStore());
    headers.add(HttpHeaders.SET_COOKIE, cookieManager.clearRefreshCookie().toString());
    return headers;
  }

  private AuthenticationResultType authenticate(AuthFlowType flow, Map<String, String> params) {
    var response =
        cognito.adminInitiateAuth(
            AdminInitiateAuthRequest.builder()
                .userPoolId(properties.userPoolId())
                .clientId(properties.clientId())
                .authFlow(flow)
                .authParameters(params)
                .build());
    AuthenticationResultType result = response.authenticationResult();
    if (result == null || result.accessToken() == null) {
      throw new AppException(ErrorCode.INVALID_REQUEST);
    }
    return result;
  }

  private void revokeRefreshToken(String refreshToken) {
    if (refreshToken == null || refreshToken.isBlank()) {
      return;
    }
    try {
      cognito.revokeToken(
          RevokeTokenRequest.builder()
              .clientId(properties.clientId())
              .clientSecret(properties.clientSecret())
              .token(refreshToken)
              .build());
    } catch (NotAuthorizedException ignored) {
      // Token already expired or revoked; cookie will still be cleared.
    }
  }

  private void globalSignOut(String accessToken) {
    if (accessToken == null || accessToken.isBlank()) {
      return;
    }
    try {
      cognito.globalSignOut(GlobalSignOutRequest.builder().accessToken(accessToken).build());
    } catch (NotAuthorizedException ignored) {
      // Access token already expired; refresh token revocation already handled.
    }
  }

  private HttpHeaders buildCookieHeaders(String username, String refreshToken) {
    HttpHeaders headers = new HttpHeaders();
    headers.setCacheControl(CacheControl.noStore());
    headers.add(
        HttpHeaders.SET_COOKIE,
        cookieManager.createRefreshCookie(username, refreshToken).toString());
    return headers;
  }

  private String extractBearerToken(String authorization) {
    if (authorization != null && authorization.startsWith(BEARER_PREFIX)) {
      return authorization.substring(BEARER_PREFIX.length()).trim();
    }
    return null;
  }

  private void addSecretHash(Map<String, String> params, String username) {
    if (properties.clientSecret() != null && !properties.clientSecret().isBlank()) {
      params.put(
          "SECRET_HASH",
          CognitoSecretHash.calculate(username, properties.clientId(), properties.clientSecret()));
    }
  }

  private TokenResponse toTokenResponse(AuthenticationResultType result) {
    return new TokenResponse(result.accessToken(), BEARER, result.expiresIn());
  }
}
