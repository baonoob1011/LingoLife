package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import com.lingolife.backend.auth.security.AuthCookieManager;
import com.lingolife.backend.auth.security.AuthCookieManager.RefreshCredentials;
import com.lingolife.backend.auth.security.CognitoSecretHash;
import com.lingolife.backend.auth.service.CognitoAuthService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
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
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException;

@Service
@RequiredArgsConstructor
public class CognitoAuthServiceImpl implements CognitoAuthService {

  private static final String BEARER = "Bearer";
  private static final String BEARER_PREFIX = "Bearer ";

  private final CognitoIdentityProviderClient cognito;
  private final CognitoProperties properties;
  private final AuthCookieManager cookieManager;

  @Override
  public TokenResponse login(LoginRequest request, HttpServletResponse response) {
    String username = request.identifier().trim();
    Map<String, String> params = new HashMap<>();
    params.put("USERNAME", username);
    params.put("PASSWORD", request.password());
    addSecretHash(params, username);

    AuthenticationResultType result = authenticate(AuthFlowType.ADMIN_USER_PASSWORD_AUTH, params);
    if (result.refreshToken() == null || result.refreshToken().isBlank()) {
      throw new AppException(ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE);
    }
    writeRefreshCookie(response, username, result.refreshToken());
    return toTokenResponse(result);
  }

  @Override
  public TokenResponse refresh(HttpServletRequest request, HttpServletResponse response) {
    RefreshCredentials credentials = cookieManager.requireRefreshCredentials(request);
    Map<String, String> params = new HashMap<>();
    params.put("REFRESH_TOKEN", credentials.refreshToken());
    addSecretHash(params, credentials.username());

    AuthenticationResultType result = authenticate(AuthFlowType.REFRESH_TOKEN_AUTH, params);
    String nextRefresh =
        result.refreshToken() == null || result.refreshToken().isBlank()
            ? credentials.refreshToken()
            : result.refreshToken();
    writeRefreshCookie(response, credentials.username(), nextRefresh);
    return toTokenResponse(result);
  }

  @Override
  public void logout(HttpServletRequest request, HttpServletResponse response) {
    String accessToken = extractBearerToken(request.getHeader(HttpHeaders.AUTHORIZATION));
    String refreshToken =
        cookieManager
            .findRefreshCredentials(request)
            .map(RefreshCredentials::refreshToken)
            .orElse(null);

    revokeRefreshToken(refreshToken);
    globalSignOut(accessToken);

    response.setHeader(HttpHeaders.CACHE_CONTROL, CacheControl.noStore().getHeaderValue());
    response.addHeader(HttpHeaders.SET_COOKIE, cookieManager.clearRefreshCookie().toString());
  }

  private AuthenticationResultType authenticate(AuthFlowType flow, Map<String, String> params) {
    try {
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
    } catch (NotAuthorizedException | UserNotFoundException denied) {
      throw AppException.unauthorized();
    }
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

  private void writeRefreshCookie(
      HttpServletResponse response, String username, String refreshToken) {
    response.setHeader(HttpHeaders.CACHE_CONTROL, CacheControl.noStore().getHeaderValue());
    response.addHeader(
        HttpHeaders.SET_COOKIE,
        cookieManager.createRefreshCookie(username, refreshToken).toString());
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
