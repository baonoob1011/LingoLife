package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.dto.request.UserListQuery;
import com.lingolife.backend.auth.entity.AccountOverview;
import com.lingolife.backend.auth.entity.AuthSessionEntity;
import com.lingolife.backend.auth.entity.RoleEntity;
import com.lingolife.backend.auth.entity.SecurityAuditLogEntity;
import com.lingolife.backend.auth.entity.UserEntity;
import com.lingolife.backend.auth.entity.UserRoleEntity;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

@Repository
public class AdminUserRepository {
  private static final Set<String> SORT_FIELDS =
      Set.of("createdAt", "username", "email", "displayName", "status", "approvalStatus");

  private final UserJpaRepository users;
  private final UserRoleJpaRepository userRoles;
  private final AuthSessionJpaRepository sessions;
  private final RefreshTokenJpaRepository refreshTokens;
  private final SecurityAuditLogJpaRepository auditLogs;

  public AdminUserRepository(
      UserJpaRepository users,
      UserRoleJpaRepository userRoles,
      AuthSessionJpaRepository sessions,
      RefreshTokenJpaRepository refreshTokens,
      SecurityAuditLogJpaRepository auditLogs) {
    this.users = users;
    this.userRoles = userRoles;
    this.sessions = sessions;
    this.refreshTokens = refreshTokens;
    this.auditLogs = auditLogs;
  }

  public List<AccountOverview> list(UserListQuery query, UUID viewerId) {
    String field =
        query.sort() != null && SORT_FIELDS.contains(query.sort()) ? query.sort() : "createdAt";
    Sort.Direction direction =
        "asc".equals(query.direction()) ? Sort.Direction.ASC : Sort.Direction.DESC;
    PageRequest page =
        PageRequest.of(
            query.page(),
            query.size(),
            Sort.by(new Sort.Order(direction, field), Sort.Order.asc("id")));
    List<UserEntity> rows = users.findAll(filter(query, viewerId), page).getContent();
    if (rows.isEmpty()) {
      return List.of();
    }
    List<UUID> ids = rows.stream().map(UserEntity::getId).toList();
    Map<UUID, List<String>> rolesByUser = new HashMap<>();
    for (Object[] entry : userRoles.findRoleNamesByUserIds(ids)) {
      rolesByUser.computeIfAbsent((UUID) entry[0], key -> new ArrayList<>()).add((String) entry[1]);
    }
    return rows.stream()
        .map(
            u ->
                new AccountOverview(
                    u.getId(),
                    u.getEmail(),
                    u.getUsername(),
                    u.getDisplayName(),
                    u.getStatus(),
                    u.getApprovalStatus(),
                    u.isEmailVerified(),
                    u.getCreatedAt(),
                    rolesByUser.getOrDefault(u.getId(), List.of())))
        .toList();
  }

  public long count(UserListQuery query, UUID viewerId) {
    return users.count(filter(query, viewerId));
  }

  private Specification<UserEntity> filter(UserListQuery query, UUID viewerId) {
    return (root, cq, cb) -> {
      List<Predicate> predicates = new ArrayList<>();
      predicates.add(cb.notEqual(root.get("id"), viewerId));

      String search = query.search() == null ? "" : query.search().strip();
      if (!search.isEmpty()) {
        String lower = search.toLowerCase(Locale.ROOT);
        predicates.add(
            cb.or(
                cb.greaterThan(cb.locate(cb.lower(root.get("email")), lower), 0),
                cb.greaterThan(cb.locate(cb.lower(root.get("username")), lower), 0)));
      }
      if (query.role() != null && !query.role().isEmpty()) {
        Subquery<Long> roleMatch = cq.subquery(Long.class);
        Root<UserRoleEntity> ur = roleMatch.from(UserRoleEntity.class);
        Join<UserRoleEntity, RoleEntity> role = ur.join("role");
        roleMatch
            .select(cb.literal(1L))
            .where(
                cb.equal(ur.get("userId"), root.get("id")),
                cb.equal(role.get("name"), query.role()));
        predicates.add(cb.exists(roleMatch));
      }
      if (query.status() != null && !query.status().isEmpty()) {
        predicates.add(cb.equal(root.get("status"), query.status()));
      }
      if (query.approvalStatus() != null && !query.approvalStatus().isEmpty()) {
        predicates.add(cb.equal(root.get("approvalStatus"), query.approvalStatus()));
      }
      return cb.and(predicates.toArray(Predicate[]::new));
    };
  }

  public long activeAdminCount() {
    return users.activeAdminCount();
  }

  public void updateApproval(UUID id, String approval, OffsetDateTime now) {
    users.updateApproval(id, approval, now);
  }

  public void updateStatus(UUID id, String status, OffsetDateTime now) {
    users.updateStatus(id, status, now);
  }

  public void revokeSessions(UUID userId, OffsetDateTime now, String reason) {
    List<UUID> activeIds =
        sessions.findActiveByUserIdForUpdate(userId).stream()
            .map(AuthSessionEntity::getId)
            .toList();
    if (activeIds.isEmpty()) {
      return;
    }
    sessions.revokeByIds(activeIds, now, reason);
    refreshTokens.revokeBySessionIds(activeIds, now);
  }

  public void audit(UUID actorId, UUID targetId, String event, String result, OffsetDateTime now) {
    UserEntity target = targetId == null ? null : users.getReferenceById(targetId);
    UserEntity actor = actorId == null ? null : users.getReferenceById(actorId);
    auditLogs.saveAndFlush(new SecurityAuditLogEntity(target, actor, event, result, now));
  }
}
