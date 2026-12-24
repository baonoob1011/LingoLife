package com.lingolife.backend.auth.infrastructure.persistence;

import com.lingolife.backend.auth.domain.User;
import com.lingolife.backend.auth.entity.AuthSessionEntity;
import com.lingolife.backend.auth.entity.RefreshTokenEntity;
import com.lingolife.backend.auth.entity.UserEntity;
import com.lingolife.backend.auth.entity.UserRoleEntity;
import com.lingolife.backend.auth.enums.AccountRole;
import com.lingolife.backend.auth.enums.AccountStatus;
import com.lingolife.backend.auth.enums.ApprovalStatus;
import com.lingolife.backend.auth.repository.AuthSessionJpaRepository;
import com.lingolife.backend.auth.repository.RefreshTokenJpaRepository;
import com.lingolife.backend.auth.repository.RoleJpaRepository;
import com.lingolife.backend.auth.repository.UserJpaRepository;
import com.lingolife.backend.auth.repository.UserRoleJpaRepository;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class AccountPersistence {
  private static final String UNIQUE_VIOLATION_SQL_STATE = "23505";
  private final UserJpaRepository users;
  private final RoleJpaRepository roles;
  private final UserRoleJpaRepository userRoles;
  private final AuthSessionJpaRepository sessions;
  private final RefreshTokenJpaRepository refreshTokens;

  public Optional<User> findByIdentifier(String identifier) {
    return users.findByIdentifier(identifier).map(UserEntity::toDomain);
  }

  public void syncEmailVerification(Long id, boolean verified, OffsetDateTime now) {
    users.syncEmailVerification(id, verified, now.toInstant());
  }

  public Optional<User> findByIdentity(String issuer, String subject) {
    return users.findByIdentityIssuerAndIdentitySubject(issuer, subject).map(UserEntity::toDomain);
  }

  public boolean identityFieldsExist(String email, String username) {
    return users.identityFieldsExist(email, username);
  }

  public void linkIdentity(Long id, String issuer, String subject, OffsetDateTime now) {
    users.linkIdentity(id, issuer, subject, now.toInstant());
  }

  public boolean hasLinkedApprovedAdmin(String issuer) {
    return users.hasLinkedApprovedAdmin(
        issuer, AccountRole.ADMIN.name(), ApprovalStatus.APPROVED.name());
  }

  public Optional<User> findById(Long id) {
    return users.findById(id).map(UserEntity::toDomain);
  }

  public Optional<User> findByIdForUpdate(Long id) {
    return users.findByIdForUpdate(id).map(UserEntity::toDomain);
  }

  public Optional<User> findByIdentifierForUpdate(String identifier) {
    return users.findByIdentifierForUpdate(identifier).map(UserEntity::toDomain);
  }

  public User insert(User user, OffsetDateTime now) {
    try {
      return users
          .saveAndFlush(
              new UserEntity(
                  user.id(),
                  user.email(),
                  user.username(),
                  user.passwordHash(),
                  user.displayName(),
                  user.status(),
                  user.approvalStatus(),
                  user.emailVerified(),
                  now,
                  user.identityIssuer(),
                  user.identitySubject()))
          .toDomain();
    } catch (DataIntegrityViolationException error) {
      throw translateUniqueViolation(error);
    }
  }

  public boolean usernameExistsForOtherUser(String username, Long userId) {
    return users.usernameExistsForOtherUser(username, userId);
  }

  public User updateProfile(Long id, String username, String displayName, OffsetDateTime now) {
    try {
      users.updateProfile(id, username, displayName, now.toInstant());
    } catch (DataIntegrityViolationException error) {
      throw translateUniqueViolation(error);
    }
    return users.findById(id).orElseThrow().toDomain();
  }

  private static DataIntegrityViolationException translateUniqueViolation(
      DataIntegrityViolationException error) {
    for (Throwable cause = error; cause != null; cause = cause.getCause()) {
      if (cause instanceof SQLException sql
          && UNIQUE_VIOLATION_SQL_STATE.equals(sql.getSQLState())) {
        return new DuplicateKeyException(error.getMessage(), error);
      }
    }
    return error;
  }

  public boolean assignRole(Long userId, String role) {
    return roles
        .findByName(role)
        .map(
            found -> {
              userRoles.saveAndFlush(new UserRoleEntity(userId, found.getId()));
              return true;
            })
        .orElse(false);
  }

  public boolean lockRole(String role) {
    return roles.lockIdByName(role).isPresent();
  }

  public boolean hasUsersWithRole(String role) {
    return userRoles.existsByRoleName(role);
  }

  public boolean hasApprovedUsersWithRole(String role) {
    return userRoles.existsApprovedByRoleName(role, ApprovalStatus.APPROVED.name());
  }

  public List<String> roles(Long userId) {
    return userRoles.findRoleNamesByUserId(userId);
  }

  public boolean isSessionActive(Long sessionId, Long userId) {
    return sessions.isSessionActive(
        sessionId,
        userId,
        AccountStatus.ACTIVE.name(),
        List.of(ApprovalStatus.NOT_REQUIRED.name(), ApprovalStatus.APPROVED.name()));
  }

  public Long createSession(
      Long userId,
      byte[] hash,
      OffsetDateTime now,
      OffsetDateTime sessionExpiry,
      OffsetDateTime refreshExpiry) {
    AuthSessionEntity session =
        sessions.saveAndFlush(
            AuthSessionEntity.builder()
                .user(users.getReferenceById(userId))
                .lastActiveAt(now)
                .expiresAt(sessionExpiry)
                .build());
    refreshTokens.saveAndFlush(
        RefreshTokenEntity.builder()
            .session(session)
            .tokenHash(hash)
            .tokenFamilyId(session.getId())
            .issuedAt(now)
            .expiresAt(refreshExpiry)
            .build());
    return session.getId();
  }

  public void revokeSession(Long id, OffsetDateTime now, String reason) {
    sessions.revokeActive(id, now, reason);
    refreshTokens.revokeBySessionId(id, now);
  }
}
