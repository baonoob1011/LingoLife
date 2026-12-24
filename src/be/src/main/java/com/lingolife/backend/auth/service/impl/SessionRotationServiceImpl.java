package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.infrastructure.persistence.SessionRotationPersistence;
import com.lingolife.backend.auth.infrastructure.persistence.SessionRotationPersistence.Session;
import com.lingolife.backend.auth.infrastructure.persistence.SessionRotationPersistence.Token;
import com.lingolife.backend.auth.service.SessionRotationService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SessionRotationServiceImpl implements SessionRotationService {
  private final int refreshLifetimeDays;
  private final SessionRotationPersistence repository;
  private final OpaqueTokens tokens = new OpaqueTokens();

  public SessionRotationServiceImpl(
      SessionRotationPersistence repository,
      @Value("${auth.refresh-lifetime-days}") int refreshLifetimeDays) {
    if (refreshLifetimeDays <= 0) {
      throw new AppException(ErrorCode.AUTH_TOKEN_CONFIGURATION_INVALID);
    }
    this.repository = repository;
    this.refreshLifetimeDays = refreshLifetimeDays;
  }

  @Transactional
  @Override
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

  private Optional<Rotation> rotateLocked(Long id, Session session, byte[] digest) {
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    if (session.revokedAt() != null || !session.expiresAt().isAfter(now)) {
      return Optional.empty();
    }
    return repository.findToken(digest).flatMap(token -> rotateToken(id, session, token, now));
  }

  private Optional<Rotation> rotateToken(
      Long id, Session session, Token parent, OffsetDateTime now) {
    if (parent.consumedAt() != null) {
      repository.revokeForReuse(id, session.userId(), now);
      // Returning normally commits revocation and the audit record before the caller sends a 401.
      return Optional.empty();
    }
    if (parent.revokedAt() != null || !parent.expiresAt().isAfter(now)) {
      return Optional.empty();
    }
    String successor = tokens.generate();
    OffsetDateTime rollingExpiry = now.plusDays(refreshLifetimeDays);
    OffsetDateTime expiry =
        rollingExpiry.isBefore(session.expiresAt()) ? rollingExpiry : session.expiresAt();
    repository.consume(parent.id(), now);
    repository.insertSuccessor(id, parent, tokens.digest(successor).orElseThrow(), now, expiry);
    return Optional.of(new Rotation(id, session.userId(), successor, expiry));
  }
}
