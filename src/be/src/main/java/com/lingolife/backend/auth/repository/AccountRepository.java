package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.entity.AuthSessionEntity;
import com.lingolife.backend.auth.entity.RefreshTokenEntity;
import com.lingolife.backend.auth.entity.User;
import com.lingolife.backend.auth.entity.UserEntity;
import com.lingolife.backend.auth.entity.UserRoleEntity;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Repository;

@Repository
public class AccountRepository {
  private final UserJpaRepository users;
  private final RoleJpaRepository roles;
  private final UserRoleJpaRepository userRoles;
  private final AuthSessionJpaRepository sessions;
  private final RefreshTokenJpaRepository refreshTokens;

  public AccountRepository(
      UserJpaRepository users,
      RoleJpaRepository roles,
      UserRoleJpaRepository userRoles,
      AuthSessionJpaRepository sessions,
      RefreshTokenJpaRepository refreshTokens) {
    this.users = users;
    this.roles = roles;
    this.userRoles = userRoles;
    this.sessions = sessions;
    this.refreshTokens = refreshTokens;
  }

  public Optional<User> findByIdentifier(String identifier) {
    return users.findByIdentifier(identifier).map(UserEntity::toDomain);
  }

  public void syncEmailVerification(UUID id, boolean verified, OffsetDateTime now) {
    users.syncEmailVerification(id, verified, now);
  }

  public Optional<User> findByIdentity(String issuer, String subject) {
    return users.findByIdentityIssuerAndIdentitySubject(issuer, subject).map(UserEntity::toDomain);
  }

  public boolean identityFieldsExist(String email, String username) {
    return users.identityFieldsExist(email, username);
  }

  public void linkIdentity(UUID id, String issuer, String subject, OffsetDateTime now) {
    users.linkIdentity(id, issuer, subject, now);
  }

  public boolean hasLinkedApprovedAdmin(String issuer) {
    return users.hasLinkedApprovedAdmin(issuer);
  }

  public Optional<User> findById(UUID id) {
    return users.findById(id).map(UserEntity::toDomain);
  }

  public Optional<User> findByIdForUpdate(UUID id) {
    return users.findByIdForUpdate(id).map(UserEntity::toDomain);
  }

  public Optional<User> findByIdentifierForUpdate(String identifier) {
    return users.findByIdentifierForUpdate(identifier).map(UserEntity::toDomain);
  }

  public void insert(User user, OffsetDateTime now) {
    try {
      users.saveAndFlush(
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
              user.identitySubject()));
    } catch (DataIntegrityViolationException error) {
      throw translateUniqueViolation(error);
    }
  }

  public boolean usernameExistsForOtherUser(String username, UUID userId) {
    return users.usernameExistsForOtherUser(username, userId);
  }

  public User updateProfile(UUID id, String username, String displayName, OffsetDateTime now) {
    try {
      users.updateProfile(id, username, displayName, now);
    } catch (DataIntegrityViolationException error) {
      throw translateUniqueViolation(error);
    }
    return users.findById(id).orElseThrow().toDomain();
  }

  private static DataIntegrityViolationException translateUniqueViolation(
      DataIntegrityViolationException error) {
    for (Throwable cause = error; cause != null; cause = cause.getCause()) {
      if (cause instanceof SQLException sql && "23505".equals(sql.getSQLState())) {
        return new DuplicateKeyException(error.getMessage(), error);
      }
    }
    return error;
  }

  public int assignRole(UUID userId, String role) {
    return roles
        .findByName(role)
        .map(
            found -> {
              userRoles.saveAndFlush(new UserRoleEntity(userId, found.getId()));
              return 1;
            })
        .orElse(0);
  }

  public boolean lockRole(String role) {
    return roles.lockIdByName(role).isPresent();
  }

  public boolean hasUsersWithRole(String role) {
    return userRoles.existsByRoleName(role);
  }

  public boolean hasApprovedUsersWithRole(String role) {
    return userRoles.existsApprovedByRoleName(role);
  }

  public List<String> roles(UUID userId) {
    return userRoles.findRoleNamesByUserId(userId);
  }

  public boolean isSessionActive(UUID sessionId, UUID userId) {
    return sessions.isSessionActive(sessionId, userId);
  }

  public void createSession(
      UUID id,
      UUID userId,
      byte[] hash,
      OffsetDateTime now,
      OffsetDateTime sessionExpiry,
      OffsetDateTime refreshExpiry) {
    AuthSessionEntity session =
        sessions.saveAndFlush(
            new AuthSessionEntity(id, users.getReferenceById(userId), now, sessionExpiry));
    refreshTokens.saveAndFlush(
        new RefreshTokenEntity(
            UUID.randomUUID(), session, hash, UUID.randomUUID(), null, now, refreshExpiry));
  }

  public void revokeSession(UUID id, OffsetDateTime now, String reason) {
    sessions.revokeActive(id, now, reason);
    refreshTokens.revokeBySessionId(id, now);
  }
}
