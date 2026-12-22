package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.repository.SessionRotationRepository;
import com.lingolife.backend.auth.repository.SessionRotationRepository.Session;
import com.lingolife.backend.auth.repository.SessionRotationRepository.Token;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SessionRotationService {
  private static final int REFRESH_LIFETIME_DAYS = 7;
  private final SessionRotationRepository repository;
  private final OpaqueTokens tokens = new OpaqueTokens();

  public SessionRotationService(SessionRotationRepository repository) {
    this.repository = repository;
  }

  @Transactional
  public Optional<Rotation> rotate(String credential) {
    return tokens
        .digest(credential)
        .flatMap(
            digest ->
                repository
                    .findSession(digest)
                    .flatMap(
                        id ->
                            repository
                                .lockSession(id)
                                .flatMap(session -> rotateLocked(id, session, digest))));
  }

  private Optional<Rotation> rotateLocked(UUID id, Session session, byte[] digest) {
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    if (session.revokedAt() != null || !session.expiresAt().isAfter(now)) {
      return Optional.empty();
    }
    return repository.findToken(digest).flatMap(token -> rotateToken(id, session, token, now));
  }

  private Optional<Rotation> rotateToken(
      UUID id, Session session, Token parent, OffsetDateTime now) {
    if (parent.consumedAt() != null) {
      repository.revokeForReuse(id, session.userId(), now);
      // Returning normally commits revocation and the audit record before the caller sends a 401.
      return Optional.empty();
    }
    if (parent.revokedAt() != null || !parent.expiresAt().isAfter(now)) {
      return Optional.empty();
    }
    String successor = tokens.generate();
    OffsetDateTime rollingExpiry = now.plusDays(REFRESH_LIFETIME_DAYS);
    OffsetDateTime expiry =
        rollingExpiry.isBefore(session.expiresAt()) ? rollingExpiry : session.expiresAt();
    repository.consume(parent.id(), now);
    repository.insertSuccessor(id, parent, tokens.digest(successor).orElseThrow(), now, expiry);
    return Optional.of(new Rotation(id, session.userId(), successor, expiry));
  }

  public record Rotation(UUID sessionId, UUID userId, String credential, OffsetDateTime expiresAt) {
    @Override
    public String toString() {
      return "Rotation[sessionId=" + sessionId + ", expiresAt=" + expiresAt + "]";
    }
  }
}
