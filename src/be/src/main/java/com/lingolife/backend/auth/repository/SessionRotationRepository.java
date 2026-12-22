package com.lingolife.backend.auth.repository;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class SessionRotationRepository {
  private final JdbcClient database;

  public SessionRotationRepository(JdbcClient database) {
    this.database = database;
  }

  public Optional<UUID> findSession(byte[] digest) {
    return database
        .sql("SELECT session_id FROM refresh_tokens WHERE token_hash = :digest")
        .param("digest", digest)
        .query(UUID.class)
        .optional();
  }

  public Optional<Session> lockSession(UUID id) {
    return database
        .sql(
            """
        SELECT user_id, expires_at, revoked_at
        FROM auth_sessions WHERE id = :id FOR UPDATE
        """)
        .param("id", id)
        .query(
            (row, number) ->
                new Session(
                    row.getObject("user_id", UUID.class),
                    row.getObject("expires_at", OffsetDateTime.class),
                    row.getObject("revoked_at", OffsetDateTime.class)))
        .optional();
  }

  public Optional<Token> findToken(byte[] digest) {
    return database
        .sql(
            """
        SELECT id, token_family_id, consumed_at, expires_at, revoked_at
        FROM refresh_tokens WHERE token_hash = :digest
        """)
        .param("digest", digest)
        .query(
            (row, number) ->
                new Token(
                    row.getObject("id", UUID.class),
                    row.getObject("token_family_id", UUID.class),
                    row.getObject("consumed_at", OffsetDateTime.class),
                    row.getObject("expires_at", OffsetDateTime.class),
                    row.getObject("revoked_at", OffsetDateTime.class)))
        .optional();
  }

  public void consume(UUID tokenId, OffsetDateTime now) {
    database
        .sql("UPDATE refresh_tokens SET consumed_at = :now WHERE id = :id")
        .param("now", now)
        .param("id", tokenId)
        .update();
  }

  public void insertSuccessor(
      UUID sessionId, Token parent, byte[] digest, OffsetDateTime now, OffsetDateTime expiry) {
    database
        .sql(
            """
        INSERT INTO refresh_tokens
          (id, session_id, token_hash, token_family_id, parent_token_id, issued_at, expires_at)
        VALUES (:id, :session, :hash, :family, :parent, :now, :expiry)
        """)
        .param("id", UUID.randomUUID())
        .param("session", sessionId)
        .param("hash", digest)
        .param("family", parent.family())
        .param("parent", parent.id())
        .param("now", now)
        .param("expiry", expiry)
        .update();
    database
        .sql("UPDATE auth_sessions SET last_active_at = :now WHERE id = :id")
        .param("now", now)
        .param("id", sessionId)
        .update();
  }

  public void revokeForReuse(UUID sessionId, UUID userId, OffsetDateTime now) {
    database
        .sql(
            """
        UPDATE auth_sessions SET revoked_at = :now, revoke_reason = 'REFRESH_REUSE'
        WHERE id = :session
        """)
        .param("now", now)
        .param("session", sessionId)
        .update();
    database
        .sql(
            """
        UPDATE refresh_tokens SET revoked_at = :now
        WHERE session_id = :session AND revoked_at IS NULL
        """)
        .param("now", now)
        .param("session", sessionId)
        .update();
    database
        .sql(
            """
        INSERT INTO security_audit_logs (user_id, event_type, result, created_at)
        VALUES (:user, 'REFRESH_REUSE', 'REVOKED', :now)
        """)
        .param("user", userId)
        .param("now", now)
        .update();
  }

  public record Session(UUID userId, OffsetDateTime expiresAt, OffsetDateTime revokedAt) {}

  public record Token(
      UUID id,
      UUID family,
      OffsetDateTime consumedAt,
      OffsetDateTime expiresAt,
      OffsetDateTime revokedAt) {}
}
