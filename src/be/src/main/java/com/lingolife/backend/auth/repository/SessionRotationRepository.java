package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.entity.RefreshTokenEntity;
import com.lingolife.backend.auth.entity.SecurityAuditLogEntity;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class SessionRotationRepository {
  private final AuthSessionJpaRepository sessions;
  private final RefreshTokenJpaRepository refreshTokens;
  private final SecurityAuditLogJpaRepository auditLogs;
  private final UserJpaRepository users;

  public SessionRotationRepository(
      AuthSessionJpaRepository sessions,
      RefreshTokenJpaRepository refreshTokens,
      SecurityAuditLogJpaRepository auditLogs,
      UserJpaRepository users) {
    this.sessions = sessions;
    this.refreshTokens = refreshTokens;
    this.auditLogs = auditLogs;
    this.users = users;
  }

  public Optional<UUID> findSession(byte[] digest) {
    return refreshTokens.findSessionIdByTokenHash(digest);
  }

  public Optional<Session> lockSession(UUID id) {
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

  public void consume(UUID tokenId, OffsetDateTime now) {
    refreshTokens.consume(tokenId, now);
  }

  public void insertSuccessor(
      UUID sessionId, Token parent, byte[] digest, OffsetDateTime now, OffsetDateTime expiry) {
    refreshTokens.saveAndFlush(
        new RefreshTokenEntity(
            UUID.randomUUID(),
            sessions.getReferenceById(sessionId),
            digest,
            parent.family(),
            parent.id(),
            now,
            expiry));
    sessions.updateLastActiveAt(sessionId, now);
  }

  public void revokeForReuse(UUID sessionId, UUID userId, OffsetDateTime now) {
    sessions.revoke(sessionId, now, "REFRESH_REUSE");
    refreshTokens.revokeBySessionId(sessionId, now);
    auditLogs.saveAndFlush(
        new SecurityAuditLogEntity(
            users.getReferenceById(userId), null, "REFRESH_REUSE", "REVOKED", now));
  }

  public record Session(UUID userId, OffsetDateTime expiresAt, OffsetDateTime revokedAt) {}

  public record Token(
      UUID id,
      UUID family,
      OffsetDateTime consumedAt,
      OffsetDateTime expiresAt,
      OffsetDateTime revokedAt) {}
}
