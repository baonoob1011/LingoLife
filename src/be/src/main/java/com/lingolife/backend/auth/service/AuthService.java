package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.request.LoginRequest;
import com.lingolife.backend.auth.dto.response.TokenResponse;
import com.lingolife.backend.auth.entity.User;
import com.lingolife.backend.auth.exception.AuthException;
import com.lingolife.backend.auth.repository.AccountRepository;
import com.lingolife.backend.auth.repository.SessionRotationRepository;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@ConditionalOnProperty(name = "auth.provider", havingValue = "local", matchIfMissing = true)
public class AuthService {
  private static final int SESSION_LIFETIME_DAYS = 30;
  private static final int REFRESH_LIFETIME_DAYS = 7;
  private final AccountRepository accounts;
  private final SessionRotationRepository sessions;
  private final SessionRotationService rotation;
  private final PasswordEncoder passwords;
  private final AccessTokens accessTokens;
  private final OpaqueTokens tokens = new OpaqueTokens();
  private final String dummyHash;

  public AuthService(
      AccountRepository accounts,
      SessionRotationRepository sessions,
      SessionRotationService rotation,
      PasswordEncoder passwords,
      AccessTokens accessTokens) {
    this.accounts = accounts;
    this.sessions = sessions;
    this.rotation = rotation;
    this.passwords = passwords;
    this.accessTokens = accessTokens;
    this.dummyHash = passwords.encode(tokens.generate());
  }

  @Transactional
  public LoginResult login(LoginRequest request) {
    var found = accounts.findByIdentifierForUpdate(request.identifier().strip());
    boolean matches =
        passwords.matches(request.password(), found.map(User::passwordHash).orElse(dummyHash));
    if (!matches || found.filter(User::canAuthenticate).isEmpty()) {
      throw AuthException.unauthorized();
    }
    User user = found.orElseThrow();
    UUID sessionId = UUID.randomUUID();
    String refresh = tokens.generate();
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    OffsetDateTime refreshExpiry = now.plusDays(REFRESH_LIFETIME_DAYS);
    accounts.createSession(
        sessionId,
        user.id(),
        tokens.digest(refresh).orElseThrow(),
        now,
        now.plusDays(SESSION_LIFETIME_DAYS),
        refreshExpiry);
    return new LoginResult(accessTokens.issue(user.id(), sessionId), refresh, refreshExpiry);
  }

  // No outer transaction: a rejected reuse must still commit the rotation service's revocation.
  public LoginResult refresh(String credential) {
    var result = rotation.rotate(credential).orElseThrow(AuthException::unauthorized);
    if (!accounts.isSessionActive(result.sessionId(), result.userId())) {
      throw AuthException.unauthorized();
    }
    return new LoginResult(
        accessTokens.issue(result.userId(), result.sessionId()),
        result.credential(),
        result.expiresAt());
  }

  @Transactional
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
                                id, OffsetDateTime.now(ZoneOffset.UTC), "LOGOUT")));
  }

  public record LoginResult(TokenResponse token, String refreshToken, OffsetDateTime expiresAt) {
    @Override
    public String toString() {
      return "LoginResult[redacted]";
    }
  }
}
