package com.lingolife.backend.auth.service;

import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.auth.repository.SessionRotationRepository;
import com.lingolife.backend.auth.repository.SessionRotationRepository.Session;
import com.lingolife.backend.auth.repository.SessionRotationRepository.Token;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

class SessionRotationServiceTest {
  private final SessionRotationRepository repository = mock(SessionRotationRepository.class);
  private final SessionRotationService service = new SessionRotationService(repository);
  private final String credential = new OpaqueTokens().generate();
  private final UUID sessionId = UUID.randomUUID();
  private final UUID userId = UUID.randomUUID();
  private final OffsetDateTime expiresAt = OffsetDateTime.now(ZoneOffset.UTC).plusDays(1);

  @Test
  void consumesParentBeforeInsertingSuccessorAndCapsExpiry() {
    Token parent = new Token(UUID.randomUUID(), UUID.randomUUID(), null, expiresAt, null);
    prepare(parent);

    var result = service.rotate(credential).orElseThrow();

    assertNotEquals(credential, result.credential());
    InOrder operations = inOrder(repository);
    operations.verify(repository).lockSession(sessionId);
    operations.verify(repository).findToken(any());
    operations.verify(repository).consume(eq(parent.id()), any());
    operations
        .verify(repository)
        .insertSuccessor(eq(sessionId), eq(parent), any(), any(), eq(expiresAt));
  }

  @Test
  void revokesSessionWhenConsumedTokenIsReused() {
    prepare(
        new Token(UUID.randomUUID(), UUID.randomUUID(), expiresAt.minusHours(1), expiresAt, null));

    assertTrue(service.rotate(credential).isEmpty());

    verify(repository).revokeForReuse(eq(sessionId), eq(userId), any());
    verify(repository, never()).insertSuccessor(any(), any(), any(), any(), any());
  }

  private void prepare(Token token) {
    when(repository.findSession(any())).thenReturn(Optional.of(sessionId));
    when(repository.lockSession(sessionId))
        .thenReturn(Optional.of(new Session(userId, expiresAt, null)));
    when(repository.findToken(any())).thenReturn(Optional.of(token));
  }
}
