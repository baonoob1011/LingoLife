package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.entity.User;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class AccountRepository {
  private final JdbcClient database;

  public AccountRepository(JdbcClient database) {
    this.database = database;
  }

  public Optional<User> findByIdentifier(String identifier) {
    return database
        .sql(
            "SELECT * FROM users WHERE lower(email) = lower(:value) OR lower(username) = lower(:value)")
        .param("value", identifier)
        .query(this::map)
        .optional();
  }

  public void syncEmailVerification(UUID id, boolean verified, OffsetDateTime now) {
    database
        .sql(
            """
        UPDATE users SET email_verified = :verified, updated_at = :now, version = version + 1
        WHERE id = :id AND email_verified IS DISTINCT FROM :verified
        """)
        .param("id", id)
        .param("verified", verified)
        .param("now", now)
        .update();
  }

  public Optional<User> findByIdentity(String issuer, String subject) {
    return database
        .sql("SELECT * FROM users WHERE identity_issuer = :issuer AND identity_subject = :subject")
        .param("issuer", issuer)
        .param("subject", subject)
        .query(this::map)
        .optional();
  }

  public boolean identityFieldsExist(String email, String username) {
    return database
        .sql(
            "SELECT EXISTS(SELECT 1 FROM users WHERE lower(email) = lower(:email) OR lower(username) = lower(:username))")
        .param("email", email)
        .param("username", username)
        .query(Boolean.class)
        .single();
  }

  public void linkIdentity(UUID id, String issuer, String subject, OffsetDateTime now) {
    database
        .sql(
            "UPDATE users SET identity_issuer = :issuer, identity_subject = :subject, password_hash = NULL, updated_at = :now, version = version + 1 WHERE id = :id AND identity_subject IS NULL")
        .param("id", id)
        .param("issuer", issuer)
        .param("subject", subject)
        .param("now", now)
        .update();
  }

  public boolean hasLinkedApprovedAdmin(String issuer) {
    return database
        .sql(
            """
        SELECT EXISTS(SELECT 1 FROM users u JOIN user_roles ur ON ur.user_id = u.id
        JOIN roles r ON r.id = ur.role_id WHERE r.name = 'ADMIN'
        AND u.approval_status = 'APPROVED' AND u.identity_subject IS NOT NULL AND u.identity_issuer = :issuer)
        """)
        .param("issuer", issuer)
        .query(Boolean.class)
        .single();
  }

  public Optional<User> findById(UUID id) {
    return database
        .sql("SELECT * FROM users WHERE id = :id")
        .param("id", id)
        .query(this::map)
        .optional();
  }

  public Optional<User> findByIdForUpdate(UUID id) {
    return database
        .sql("SELECT * FROM users WHERE id = :id FOR UPDATE")
        .param("id", id)
        .query(this::map)
        .optional();
  }

  public Optional<User> findByIdentifierForUpdate(String identifier) {
    return database
        .sql(
            "SELECT * FROM users WHERE lower(email) = lower(:value) OR lower(username) = lower(:value) FOR UPDATE")
        .param("value", identifier)
        .query(this::map)
        .optional();
  }

  public void insert(User user, OffsetDateTime now) {
    database
        .sql(
            """
        INSERT INTO users (id, email, username, password_hash, display_name, status,
            approval_status, email_verified, password_changed_at, created_at, updated_at, identity_issuer, identity_subject)
        VALUES (:id, :email, :username, :hash, :name, :status, :approval, :verified, :now, :now, :now, :issuer, :subject)
        """)
        .param("id", user.id())
        .param("email", user.email())
        .param("username", user.username())
        .param("hash", user.passwordHash())
        .param("name", user.displayName())
        .param("status", user.status())
        .param("approval", user.approvalStatus())
        .param("verified", user.emailVerified())
        .param("issuer", user.identityIssuer())
        .param("subject", user.identitySubject())
        .param("now", now)
        .update();
  }

  public boolean usernameExistsForOtherUser(String username, UUID userId) {
    return database
        .sql(
            """
        SELECT EXISTS(SELECT 1 FROM users
        WHERE lower(username) = lower(:username) AND id <> :id)
        """)
        .param("username", username)
        .param("id", userId)
        .query(Boolean.class)
        .single();
  }

  public User updateProfile(UUID id, String username, String displayName, OffsetDateTime now) {
    return database
        .sql(
            """
        UPDATE users SET username = :username, display_name = :name,
            updated_at = :now, version = version + 1
        WHERE id = :id RETURNING *
        """)
        .param("id", id)
        .param("username", username)
        .param("name", displayName)
        .param("now", now)
        .query(this::map)
        .single();
  }

  public int assignRole(UUID userId, String role) {
    return database
        .sql(
            """
        INSERT INTO user_roles (user_id, role_id)
        SELECT :id, id FROM roles WHERE name = :role
        """)
        .param("id", userId)
        .param("role", role)
        .update();
  }

  public boolean lockRole(String role) {
    return database
        .sql("SELECT id FROM roles WHERE name = :role FOR NO KEY UPDATE")
        .param("role", role)
        .query(Long.class)
        .optional()
        .isPresent();
  }

  public boolean hasUsersWithRole(String role) {
    return database
        .sql(
            """
        SELECT EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
        WHERE r.name = :role)
        """)
        .param("role", role)
        .query(Boolean.class)
        .single();
  }

  public boolean hasApprovedUsersWithRole(String role) {
    return database
        .sql(
            """
        SELECT EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
        JOIN users u ON u.id = ur.user_id WHERE r.name = :role AND u.approval_status = 'APPROVED')
        """)
        .param("role", role)
        .query(Boolean.class)
        .single();
  }

  public List<String> roles(UUID userId) {
    return database
        .sql(
            """
        SELECT r.name FROM roles r JOIN user_roles ur ON ur.role_id = r.id
        WHERE ur.user_id = :id ORDER BY r.name
        """)
        .param("id", userId)
        .query(String.class)
        .list();
  }

  public boolean isSessionActive(UUID sessionId, UUID userId) {
    return database
        .sql(
            """
        SELECT EXISTS(SELECT 1 FROM auth_sessions s JOIN users u ON u.id = s.user_id
        WHERE s.id = :session AND s.user_id = :user AND s.revoked_at IS NULL
        AND s.expires_at > CURRENT_TIMESTAMP AND u.status = 'ACTIVE'
        AND u.approval_status IN ('NOT_REQUIRED', 'APPROVED'))
        """)
        .param("session", sessionId)
        .param("user", userId)
        .query(Boolean.class)
        .single();
  }

  public void createSession(
      UUID id,
      UUID userId,
      byte[] hash,
      OffsetDateTime now,
      OffsetDateTime sessionExpiry,
      OffsetDateTime refreshExpiry) {
    database
        .sql(
            """
        INSERT INTO auth_sessions (id, user_id, created_at, last_active_at, expires_at)
        VALUES (:id, :user, :now, :now, :expiry)
        """)
        .param("id", id)
        .param("user", userId)
        .param("now", now)
        .param("expiry", sessionExpiry)
        .update();
    database
        .sql(
            """
        INSERT INTO refresh_tokens (id, session_id, token_hash, token_family_id, issued_at, expires_at)
        VALUES (:id, :session, :hash, :family, :now, :expiry)
        """)
        .param("id", UUID.randomUUID())
        .param("session", id)
        .param("hash", hash)
        .param("family", UUID.randomUUID())
        .param("now", now)
        .param("expiry", refreshExpiry)
        .update();
  }

  public void revokeSession(UUID id, OffsetDateTime now, String reason) {
    database
        .sql(
            """
        UPDATE auth_sessions SET revoked_at = :now, revoke_reason = :reason
        WHERE id = :id AND revoked_at IS NULL
        """)
        .param("reason", reason)
        .param("id", id)
        .param("now", now)
        .update();
    database
        .sql(
            "UPDATE refresh_tokens SET revoked_at = :now WHERE session_id = :id AND revoked_at IS NULL")
        .param("id", id)
        .param("now", now)
        .update();
  }

  private User map(ResultSet row, int index) throws SQLException {
    return new User(
        row.getObject("id", UUID.class),
        row.getString("email"),
        row.getString("username"),
        row.getString("password_hash"),
        row.getString("display_name"),
        row.getString("status"),
        row.getString("approval_status"),
        row.getBoolean("email_verified"),
        row.getObject("created_at", OffsetDateTime.class),
        row.getString("identity_issuer"),
        row.getString("identity_subject"));
  }
}
