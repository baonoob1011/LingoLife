package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.request.UserListQuery;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import com.lingolife.backend.auth.dto.response.UserPageResponse;
import com.lingolife.backend.auth.entity.User;
import com.lingolife.backend.auth.exception.AuthException;
import com.lingolife.backend.auth.infrastructure.KeycloakClient;
import com.lingolife.backend.auth.mapper.AccountMapper;
import com.lingolife.backend.auth.repository.AccountRepository;
import com.lingolife.backend.auth.repository.AdminUserRepository;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminUserService {
  private final AccountRepository accounts;
  private final AdminUserRepository administration;
  private final AccountMapper mapper;
  private final KeycloakClient keycloak;

  public AdminUserService(
      AccountRepository accounts,
      AdminUserRepository administration,
      AccountMapper mapper,
      ObjectProvider<KeycloakClient> keycloak) {
    this.accounts = accounts;
    this.administration = administration;
    this.mapper = mapper;
    this.keycloak = keycloak.getIfAvailable();
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public UserPageResponse list(UUID actorId, UserListQuery query) {
    requireAdmin(actorId);
    return page(actorId, query);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public UserPageResponse pending(UUID actorId, UserListQuery query) {
    requireAdmin(actorId);
    if (query.approvalStatus() != null && !"PENDING".equals(query.approvalStatus())) {
      throw new AuthException(
          HttpStatus.BAD_REQUEST,
          "INVALID_REQUEST",
          "Pending list requires PENDING approval status");
    }
    return page(
        actorId,
        new UserListQuery(
            query.page(),
            query.size(),
            query.search(),
            query.role(),
            query.status(),
            "PENDING",
            query.sort(),
            query.direction()));
  }

  @Transactional(readOnly = true)
  public AccountResponse detail(UUID actorId, UUID targetId) {
    requireAdmin(actorId);
    return response(targetId);
  }

  @Transactional
  public AccountResponse approve(UUID actorId, UUID targetId) {
    return review(actorId, targetId, "APPROVED", "ACCOUNT_APPROVED");
  }

  @Transactional
  public AccountResponse reject(UUID actorId, UUID targetId) {
    return review(actorId, targetId, "REJECTED", "ACCOUNT_REJECTED");
  }

  @Transactional
  public AccountResponse changeStatus(UUID actorId, UUID targetId, String status) {
    lockAdministration();
    requireAdmin(actorId);
    User target = lockedUser(targetId);
    if (status.equals(target.status())) {
      return response(targetId);
    }
    if (!"ACTIVE".equals(status)) {
      boolean activeAdmin =
          "ACTIVE".equals(target.status())
              && "APPROVED".equals(target.approvalStatus())
              && accounts.roles(targetId).contains("ADMIN");
      if (activeAdmin && administration.activeAdminCount() <= 1) {
        throw conflict("LAST_ADMIN", "Cannot disable the last active administrator");
      }
      if (actorId.equals(targetId)) {
        throw conflict("SELF_STATUS_CHANGE", "Administrators cannot disable their own account");
      }
    }
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    administration.updateStatus(targetId, status, now);
    syncIdentity(target, status, target.approvalStatus());
    if (!"ACTIVE".equals(status)) {
      administration.revokeSessions(targetId, now, "STATUS_CHANGED");
    }
    administration.audit(actorId, targetId, "ACCOUNT_STATUS_CHANGED", status, now);
    return response(targetId);
  }

  private AccountResponse review(UUID actorId, UUID targetId, String approval, String event) {
    lockAdministration();
    requireAdmin(actorId);
    User target = lockedUser(targetId);
    var roles = accounts.roles(targetId);
    if (!"PENDING".equals(target.approvalStatus())
        || !(roles.contains("ADMIN") || roles.contains("MODERATOR"))) {
      throw conflict("NOT_PENDING", "Only pending ADMIN or MODERATOR accounts can be reviewed");
    }
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    administration.updateApproval(targetId, approval, now);
    syncIdentity(target, target.status(), approval);
    if ("REJECTED".equals(approval)) {
      administration.revokeSessions(targetId, now, "APPROVAL_REJECTED");
    }
    administration.audit(actorId, targetId, event, approval, now);
    return response(targetId);
  }

  private void syncIdentity(User target, String status, String approval) {
    if (keycloak == null || target.identitySubject() == null) {
      return;
    }
    if (!keycloak.issuer().equals(target.identityIssuer())) {
      throw new IllegalStateException("Account identity belongs to a different issuer");
    }
    boolean enabled =
        "ACTIVE".equals(status)
            && ("APPROVED".equals(approval)
                || "NOT_REQUIRED".equals(approval)
                || "PENDING".equals(approval));
    keycloak.setEnabled(target.identitySubject(), enabled);
  }

  private void lockAdministration() {
    if (!accounts.lockRole("ADMIN")) {
      throw new IllegalStateException("ADMIN role is missing");
    }
  }

  private void requireAdmin(UUID actorId) {
    User actor = accounts.findById(actorId).orElseThrow(AuthException::unauthorized);
    if (!actor.canAuthenticate()
        || !"APPROVED".equals(actor.approvalStatus())
        || !accounts.roles(actorId).contains("ADMIN")) {
      throw new AuthException(
          HttpStatus.FORBIDDEN, "FORBIDDEN", "An active approved ADMIN is required");
    }
  }

  private User lockedUser(UUID id) {
    return accounts.findByIdForUpdate(id).orElseThrow(this::notFound);
  }

  private AccountResponse response(UUID id) {
    User user = accounts.findById(id).orElseThrow(this::notFound);
    return mapper.toResponse(user, accounts.roles(id));
  }

  private UserPageResponse page(UUID actorId, UserListQuery query) {
    long total = administration.count(query, actorId);
    var content = administration.list(query, actorId).stream().map(mapper::toResponse).toList();
    long pages = total / query.size() + (total % query.size() == 0 ? 0 : 1);
    return new UserPageResponse(content, query.page(), query.size(), total, pages);
  }

  private AuthException notFound() {
    return new AuthException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found");
  }

  private AuthException conflict(String code, String message) {
    return new AuthException(HttpStatus.CONFLICT, code, message);
  }
}
