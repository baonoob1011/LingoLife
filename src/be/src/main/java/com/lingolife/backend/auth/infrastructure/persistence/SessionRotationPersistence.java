package com.lingolife.backend.auth.infrastructure.persistence;

import com.lingolife.backend.auth.entity.RefreshTokenEntity;
import com.lingolife.backend.auth.entity.SecurityAuditLogEntity;
import com.lingolife.backend.auth.enums.SecurityAuditEvent;
import com.lingolife.backend.auth.enums.SecurityAuditResult;
import com.lingolife.backend.auth.enums.SessionRevokeReason;
import com.lingolife.backend.auth.repository.AuthSessionJpaRepository;
import com.lingolife.backend.auth.repository.RefreshTokenJpaRepository;
import com.lingolife.backend.auth.repository.SecurityAuditLogJpaRepository;
import com.lingolife.backend.auth.repository.UserJpaRepository;
import java.time.OffsetDateTime;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class SessionRotationPersistence {
  private final AuthSessionJpaRepository sessions;
  private final RefreshTokenJpaRepository refreshTokens;
  private final SecurityAuditLogJpaRepository auditLogs;
  private final UserJpaRepository users;

  public Optional<Long> findSession(byte[] digest) {
    return refreshTokens.findSessionIdByTokenHash(digest);
  }

  public Optional<Session> lockSession(Long id) {
    return sessions
        .findByIdForUpdate(id)
        .map(s -> new Session(s.getUser().getId(), s.getExpiresAt(), s.getRevokedAt()));
  }

  public Optional<Token> findToken(byte[] digest) {
    return refreshTokens
        .findByTokenHash(digest)
        .map(
            t ->
                new Token(
                    t.getId(),
                    t.getTokenFamilyId(),
                    t.getConsumedAt(),
                    t.getExpiresAt(),
                    t.getRevokedAt()));
  }

  public void consume(Long tokenId, OffsetDateTime now) {
    refreshTokens.consume(tokenId, now);
  }

  public void insertSuccessor(
      Long sessionId, Token parent, byte[] digest, OffsetDateTime now, OffsetDateTime expiry) {
    refreshTokens.saveAndFlush(
        RefreshTokenEntity.builder()
            .session(sessions.getReferenceById(sessionId))
            .tokenHash(digest)
            .tokenFamilyId(parent.family())
            .parentTokenId(parent.id())
            .issuedAt(now)
            .expiresAt(expiry)
            .build());
    sessions.updateLastActiveAt(sessionId, now);
  }

  public void revokeForReuse(Long sessionId, Long userId, OffsetDateTime now) {
    sessions.revoke(sessionId, now, SessionRevokeReason.REFRESH_REUSE.name());
    refreshTokens.revokeBySessionId(sessionId, now);
    auditLogs.saveAndFlush(
        new SecurityAuditLogEntity(
            users.getReferenceById(userId),
            null,
            SecurityAuditEvent.REFRESH_REUSE.name(),
            SecurityAuditResult.REVOKED.name(),
            now));
  }

  public record Session(Long userId, OffsetDateTime expiresAt, OffsetDateTime revokedAt) {}

  public record Token(
      Long id,
      Long family,
      OffsetDateTime consumedAt,
      OffsetDateTime expiresAt,
      OffsetDateTime revokedAt) {}
}
