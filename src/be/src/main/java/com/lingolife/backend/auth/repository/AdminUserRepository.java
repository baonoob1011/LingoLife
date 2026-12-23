package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.dto.request.UserListQuery;
import com.lingolife.backend.auth.entity.AccountOverview;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class AdminUserRepository {
  private static final String FILTER =
      """
      WHERE u.id <> :viewer
      AND (:search = '' OR strpos(lower(u.email), lower(:search)) > 0
        OR strpos(lower(u.username), lower(:search)) > 0)
      AND (:role = '' OR EXISTS(SELECT 1 FROM user_roles f JOIN roles fr ON fr.id = f.role_id
        WHERE f.user_id = u.id AND fr.name = :role))
      AND (:status = '' OR u.status = :status)
      AND (:approval = '' OR u.approval_status = :approval)
      """;
  private static final Map<String, String> SORT_COLUMNS =
      Map.of(
          "createdAt",
          "u.created_at",
          "username",
          "u.username",
          "email",
          "u.email",
          "displayName",
          "u.display_name",
          "status",
          "u.status",
          "approvalStatus",
          "u.approval_status");
  private final JdbcClient database;

  public AdminUserRepository(JdbcClient database) {
    this.database = database;
  }

  public List<AccountOverview> list(UserListQuery query, UUID viewerId) {
    String sort = SORT_COLUMNS.getOrDefault(query.sort(), "u.created_at");
    String direction = "asc".equals(query.direction()) ? "ASC" : "DESC";
    String sql =
        """
        SELECT u.id, u.email, u.username, u.display_name, u.status, u.approval_status,
          u.email_verified, u.created_at,
          coalesce(array_agg(r.name ORDER BY r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS role_names
        FROM users u LEFT JOIN user_roles ur ON ur.user_id = u.id LEFT JOIN roles r ON r.id = ur.role_id
        """
            + FILTER
            + " GROUP BY u.id ORDER BY "
            + sort
            + " "
            + direction
            + ", u.id ASC LIMIT :limit OFFSET :offset";
    return filtered(sql, query, viewerId)
        .param("limit", query.size())
        .param("offset", (long) query.page() * query.size())
        .query(
            (row, index) ->
                new AccountOverview(
                    row.getObject("id", UUID.class),
                    row.getString("email"),
                    row.getString("username"),
                    row.getString("display_name"),
                    row.getString("status"),
                    row.getString("approval_status"),
                    row.getBoolean("email_verified"),
                    row.getObject("created_at", OffsetDateTime.class),
                    Arrays.asList((String[]) row.getArray("role_names").getArray())))
        .list();
  }

  public long count(UserListQuery query, UUID viewerId) {
    return filtered("SELECT count(*) FROM users u " + FILTER, query, viewerId)
        .query(Long.class)
        .single();
  }

  private JdbcClient.StatementSpec filtered(String sql, UserListQuery query, UUID viewerId) {
    return database
        .sql(sql)
        .param("viewer", viewerId)
        .param("search", query.search() == null ? "" : query.search().strip())
        .param("role", query.role() == null ? "" : query.role())
        .param("status", query.status() == null ? "" : query.status())
        .param("approval", query.approvalStatus() == null ? "" : query.approvalStatus());
  }

  public long activeAdminCount() {
    return database
        .sql(
            """
        SELECT count(*) FROM users u WHERE u.status = 'ACTIVE' AND u.approval_status = 'APPROVED'
        AND EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
          WHERE ur.user_id = u.id AND r.name = 'ADMIN')
        """)
        .query(Long.class)
        .single();
  }

  public void updateApproval(UUID id, String approval, OffsetDateTime now) {
    database
        .sql(
            "UPDATE users SET approval_status = :approval, updated_at = :now, version = version + 1 WHERE id = :id")
        .param("id", id)
        .param("approval", approval)
        .param("now", now)
        .update();
  }

  public void updateStatus(UUID id, String status, OffsetDateTime now) {
    database
        .sql(
            "UPDATE users SET status = :status, updated_at = :now, version = version + 1 WHERE id = :id")
        .param("id", id)
        .param("status", status)
        .param("now", now)
        .update();
  }

  public void revokeSessions(UUID userId, OffsetDateTime now, String reason) {
    List<UUID> sessions =
        database
            .sql(
                """
        SELECT id FROM auth_sessions WHERE user_id = :user AND revoked_at IS NULL ORDER BY id FOR UPDATE
        """)
            .param("user", userId)
            .query(UUID.class)
            .list();
    if (sessions.isEmpty()) {
      return;
    }
    database
        .sql(
            "UPDATE auth_sessions SET revoked_at = :now, revoke_reason = :reason WHERE id IN (:sessions)")
        .param("now", now)
        .param("reason", reason)
        .param("sessions", sessions)
        .update();
    database
        .sql(
            "UPDATE refresh_tokens SET revoked_at = :now WHERE session_id IN (:sessions) AND revoked_at IS NULL")
        .param("now", now)
        .param("sessions", sessions)
        .update();
  }

  public void audit(UUID actorId, UUID targetId, String event, String result, OffsetDateTime now) {
    database
        .sql(
            """
        INSERT INTO security_audit_logs (user_id, actor_user_id, event_type, result, created_at)
        VALUES (:target, :actor, :event, :result, :now)
        """)
        .param("target", targetId)
        .param("actor", actorId)
        .param("event", event)
        .param("result", result)
        .param("now", now)
        .update();
  }
}
