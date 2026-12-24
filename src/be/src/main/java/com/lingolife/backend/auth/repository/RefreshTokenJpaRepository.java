package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.entity.RefreshTokenEntity;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface RefreshTokenJpaRepository extends JpaRepository<RefreshTokenEntity, UUID> {
  Optional<RefreshTokenEntity> findByTokenHash(byte[] tokenHash);

  @Query("SELECT t.session.id FROM RefreshTokenEntity t WHERE t.tokenHash = :digest")
  Optional<UUID> findSessionIdByTokenHash(@Param("digest") byte[] digest);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query("UPDATE RefreshTokenEntity t SET t.consumedAt = :now WHERE t.id = :id")
  int consume(@Param("id") UUID id, @Param("now") OffsetDateTime now);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      """
      UPDATE RefreshTokenEntity t SET t.revokedAt = :now
      WHERE t.session.id = :sessionId AND t.revokedAt IS NULL
      """)
  int revokeBySessionId(@Param("sessionId") UUID sessionId, @Param("now") OffsetDateTime now);

  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      """
      UPDATE RefreshTokenEntity t SET t.revokedAt = :now
      WHERE t.session.id IN :sessionIds AND t.revokedAt IS NULL
      """)
  int revokeBySessionIds(
      @Param("sessionIds") Collection<UUID> sessionIds, @Param("now") OffsetDateTime now);
}
