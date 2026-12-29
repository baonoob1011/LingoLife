package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.auth.dto.request.ForgotPasswordRequest;
import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.dto.request.ResendVerificationRequest;
import com.lingolife.backend.auth.dto.request.ResetPasswordRequest;
import com.lingolife.backend.auth.dto.request.VerifyEmailRequest;
import com.lingolife.backend.auth.dto.response.AuthSessionResponse;
import com.lingolife.backend.auth.dto.response.RegisterResponse;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import com.lingolife.backend.auth.security.AuthCookieManager;
import com.lingolife.backend.auth.security.AuthCookieManager.RefreshCredentials;
import com.lingolife.backend.auth.security.CognitoSecretHash;
import com.lingolife.backend.auth.service.CognitoAuthService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.provisioning.dto.response.PlayerBootstrapResponse;
import com.lingolife.backend.provisioning.service.PlayerProvisioningService;
import com.lingolife.backend.user.service.CurrentUserService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminInitiateAuthRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthFlowType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AuthenticationResultType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ConfirmForgotPasswordRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ConfirmSignUpRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ForgotPasswordRequest.Builder;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GetTokensFromRefreshTokenRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GetUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GetUserResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GlobalSignOutRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.NotAuthorizedException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ResendConfirmationCodeRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.RevokeTokenRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.SignUpRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.SignUpResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UnauthorizedException;

@Service
@RequiredArgsConstructor
public class CognitoAuthServiceImpl implements CognitoAuthService {

  private static final Logger LOG = LoggerFactory.getLogger(CognitoAuthServiceImpl.class);

  private static final String BEARER = "Bearer";

  private static final String BEARER_PREFIX = "Bearer ";

  private final CognitoIdentityProviderClient cognito;

  private final CognitoProperties properties;

  private final AuthCookieManager cookieManager;

  private final PlayerProvisioningService playerProvisioningService;

  private final CurrentUserService currentUserService;

  @Override
  public RegisterResponse register(RegisterRequest request) {
    String email = request.email().trim().toLowerCase();
    String displayName = request.displayName().trim();
    SignUpRequest.Builder builder =
        SignUpRequest.builder()
            .clientId(properties.clientId())
            .username(email)
            .password(request.password())
            .userAttributes(
                List.of(
                    AttributeType.builder().name("email").value(email).build(),
                    AttributeType.builder().name("name").value(displayName).build()));
    String secretHash = computeSecretHash(email);
    if (secretHash != null) {
      builder.secretHash(secretHash);
    }

    SignUpResponse response = cognito.signUp(builder.build());
    boolean confirmed = Boolean.TRUE.equals(response.userConfirmed());
    if (confirmed && response.userSub() != null && !response.userSub().isBlank()) {
      playerProvisioningService.provisionOrLoad(response.userSub(), email, displayName);
    }
    return new RegisterResponse(
        email,
        !confirmed,
        confirmed
            ? "Account created and ready to sign in."
            : "Verification code sent to your email.");
  }

  @Override
  public void verifyEmail(VerifyEmailRequest request) {
    String email = request.email().trim().toLowerCase();
    ConfirmSignUpRequest.Builder builder =
        ConfirmSignUpRequest.builder()
            .clientId(properties.clientId())
            .username(email)
            .confirmationCode(request.code().trim());
    String secretHash = computeSecretHash(email);
    if (secretHash != null) {
      builder.secretHash(secretHash);
    }
    cognito.confirmSignUp(builder.build());
  }

  @Override
  public void resendVerification(ResendVerificationRequest request) {
    String email = request.email().trim().toLowerCase();
    ResendConfirmationCodeRequest.Builder builder =
        ResendConfirmationCodeRequest.builder().clientId(properties.clientId()).username(email);
    String secretHash = computeSecretHash(email);
    if (secretHash != null) {
      builder.secretHash(secretHash);
    }
    cognito.resendConfirmationCode(builder.build());
  }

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
    GetTokensFromRefreshTokenRequest.Builder refreshRequest =
        GetTokensFromRefreshTokenRequest.builder()
            .clientId(properties.clientId())
            .refreshToken(credentials.refreshToken());
    if (properties.clientSecret() != null && !properties.clientSecret().isBlank()) {
      refreshRequest.clientSecret(properties.clientSecret());
    }

    var response = cognito.getTokensFromRefreshToken(refreshRequest.build());
    AuthenticationResultType result = response == null ? null : response.authenticationResult();
    if (result == null || result.accessToken() == null) {
      throw new AppException(ErrorCode.INVALID_REQUEST);
    }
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

  @Override
  public void forgotPassword(ForgotPasswordRequest request) {
    String email = request.email().trim().toLowerCase();
    Builder builder =
        software.amazon.awssdk.services.cognitoidentityprovider.model.ForgotPasswordRequest
            .builder()
            .clientId(properties.clientId())
            .username(email);
    String secretHash = computeSecretHash(email);
    if (secretHash != null) {
      builder.secretHash(secretHash);
    }
    cognito.forgotPassword(builder.build());
  }

  @Override
  public void resetPassword(ResetPasswordRequest request) {
    String email = request.email().trim().toLowerCase();
    ConfirmForgotPasswordRequest.Builder builder =
        ConfirmForgotPasswordRequest.builder()
            .clientId(properties.clientId())
            .username(email)
            .confirmationCode(request.code().trim())
            .password(request.newPassword());
    String secretHash = computeSecretHash(email);
    if (secretHash != null) {
      builder.secretHash(secretHash);
    }
    cognito.confirmForgotPassword(builder.build());
  }

  @Override
  public PlayerBootstrapResponse getCurrentUser() {
    Jwt jwt = currentUserService.requireCurrentJwt();
    String sub = jwt.getSubject();
    String email = jwt.getClaimAsString("email");
    String name = jwt.getClaimAsString("name");
    if ((email == null || email.isBlank()) && jwt.getTokenValue() != null) {
      try {
        GetUserResponse userInfo =
            cognito.getUser(GetUserRequest.builder().accessToken(jwt.getTokenValue()).build());
        for (AttributeType attr : userInfo.userAttributes()) {
          if ("email".equals(attr.name()) && (email == null || email.isBlank())) {
            email = attr.value();
          } else if ("name".equals(attr.name()) && (name == null || name.isBlank())) {
            name = attr.value();
          }
        }
      } catch (CognitoIdentityProviderException | SdkClientException ex) {
        LOG.warn("Cognito getUser unavailable, falling back to JWT claims: {}", ex.getMessage());
      }
    }
    if (name == null || name.isBlank()) {
      name = jwt.getClaimAsString("username");
    }
    return playerProvisioningService.provisionOrLoad(sub, email, name);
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
    } catch (NotAuthorizedException | UnauthorizedException ex) {
      LOG.debug("Refresh token already expired or revoked during logout: {}", ex.getMessage());
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.warn("Failed to revoke refresh token with Cognito during logout: {}", ex.getMessage());
      throw new AppException(
          ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE,
          "Unable to revoke session with identity provider; please retry sign out");
    }
  }

  private void globalSignOut(String accessToken) {
    if (accessToken == null || accessToken.isBlank()) {
      return;
    }
    try {
      cognito.globalSignOut(GlobalSignOutRequest.builder().accessToken(accessToken).build());
    } catch (NotAuthorizedException ex) {
      LOG.debug(
          "Access token already expired or invalid during global sign-out: {}", ex.getMessage());
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.warn(
          "Failed to perform Cognito global sign-out during logout; clearing cookie anyway: {}",
          ex.getMessage());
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
    String secretHash = computeSecretHash(username);
    if (secretHash != null) {
      params.put("SECRET_HASH", secretHash);
    }
  }

  private String computeSecretHash(String username) {
    if (properties.clientSecret() != null && !properties.clientSecret().isBlank()) {
      return CognitoSecretHash.calculate(
          username, properties.clientId(), properties.clientSecret());
    }
    return null;
  }

  private TokenResponse toTokenResponse(AuthenticationResultType result) {
    return new TokenResponse(result.accessToken(), BEARER, result.expiresIn());
  }
}
