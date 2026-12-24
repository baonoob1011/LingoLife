package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.domain.User;
import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.enums.SessionRevokeReason;
import com.lingolife.backend.auth.infrastructure.persistence.AccountPersistence;
import com.lingolife.backend.auth.infrastructure.persistence.SessionRotationPersistence;
import com.lingolife.backend.auth.service.AccessTokens;
import com.lingolife.backend.auth.service.AuthService;
import com.lingolife.backend.auth.service.SessionRotationService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@ConditionalOnProperty(name = "auth.provider", havingValue = "local", matchIfMissing = true)
public class AuthServiceImpl implements AuthService {
  private final int sessionLifetimeDays;
  private final int refreshLifetimeDays;
  private final AccountPersistence accounts;
  private final SessionRotationPersistence sessions;
  private final SessionRotationService rotation;
  private final PasswordEncoder passwords;
  private final AccessTokens accessTokens;
  private final OpaqueTokens tokens = new OpaqueTokens();
  private final String dummyHash;

  public AuthServiceImpl(
      AccountPersistence accounts,
      SessionRotationPersistence sessions,
      SessionRotationService rotation,
      PasswordEncoder passwords,
      AccessTokens accessTokens,
      @Value("${auth.session-lifetime-days}") int sessionLifetimeDays,
      @Value("${auth.refresh-lifetime-days}") int refreshLifetimeDays) {
    if (sessionLifetimeDays <= 0
        || refreshLifetimeDays <= 0
        || refreshLifetimeDays > sessionLifetimeDays) {
      throw new AppException(ErrorCode.AUTH_TOKEN_CONFIGURATION_INVALID);
    }
    this.accounts = accounts;
    this.sessions = sessions;
    this.rotation = rotation;
    this.passwords = passwords;
    this.accessTokens = accessTokens;
    this.sessionLifetimeDays = sessionLifetimeDays;
    this.refreshLifetimeDays = refreshLifetimeDays;
    this.dummyHash = passwords.encode(tokens.generate());
  }

  @Transactional
  @Override
  public LoginResult login(LoginRequest request) {
    var found = accounts.findByIdentifierForUpdate(request.identifier().strip());
    boolean matches =
        passwords.matches(request.password(), found.map(User::passwordHash).orElse(dummyHash));
    if (!matches || found.filter(User::canAuthenticate).isEmpty()) {
      throw AppException.unauthorized();
    }
    User user = found.orElseThrow();
    String refresh = tokens.generate();
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    OffsetDateTime refreshExpiry = now.plusDays(refreshLifetimeDays);
    Long sessionId =
        accounts.createSession(
            user.id(),
            tokens.digest(refresh).orElseThrow(),
            now,
            now.plusDays(sessionLifetimeDays),
            refreshExpiry);
    return new LoginResult(accessTokens.issue(user.id(), sessionId), refresh, refreshExpiry);
  }

  // No outer transaction: a rejected reuse must still commit the rotation service's revocation.
  @Override
  public LoginResult refresh(String credential) {
    var result = rotation.rotate(credential).orElseThrow(AppException::unauthorized);
    if (!accounts.isSessionActive(result.sessionId(), result.userId())) {
      throw AppException.unauthorized();
    }
    return new LoginResult(
        accessTokens.issue(result.userId(), result.sessionId()),
        result.credential(),
        result.expiresAt());
  }

  @Transactional
  @Override
  public void logout(String credential) {
    tokens
        .digest(credential)
        .flatMap(sessions::findSession)
        .ifPresent(
            id ->
                sessions
                    .lockSession(id)
                    .ifPresent(
                        session ->
                            accounts.revokeSession(
                                id,
                                OffsetDateTime.now(ZoneOffset.UTC),
                                SessionRevokeReason.LOGOUT.name())));
  }
}
