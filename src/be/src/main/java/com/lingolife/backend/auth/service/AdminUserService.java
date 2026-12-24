package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.domain.User;
import com.lingolife.backend.auth.dto.request.UserListQuery;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import com.lingolife.backend.auth.dto.response.UserPageResponse;
import com.lingolife.backend.auth.infrastructure.KeycloakClient;
import com.lingolife.backend.auth.mapper.AccountMapper;
import com.lingolife.backend.auth.repository.AccountRepository;
import com.lingolife.backend.auth.repository.AdminUserRepository;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.springframework.beans.factory.ObjectProvider;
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
  public UserPageResponse list(Long actorId, UserListQuery query) {
    requireAdmin(actorId);
    return page(actorId, query);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public UserPageResponse pending(Long actorId, UserListQuery query) {
    requireAdmin(actorId);
    if (query.approvalStatus() != null && !"PENDING".equals(query.approvalStatus())) {
      throw new AppException(
          ErrorCode.INVALID_REQUEST, "Pending list requires PENDING approval status");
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
  public AccountResponse detail(Long actorId, Long targetId) {
    requireAdmin(actorId);
    return response(targetId);
  }

  @Transactional
  public AccountResponse approve(Long actorId, Long targetId) {
    return review(actorId, targetId, "APPROVED", "ACCOUNT_APPROVED");
  }

  @Transactional
  public AccountResponse reject(Long actorId, Long targetId) {
    return review(actorId, targetId, "REJECTED", "ACCOUNT_REJECTED");
  }

  @Transactional
  public AccountResponse changeStatus(Long actorId, Long targetId, String status) {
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
        throw new AppException(ErrorCode.LAST_ADMIN);
      }
      if (actorId.equals(targetId)) {
        throw new AppException(ErrorCode.SELF_STATUS_CHANGE);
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

  private AccountResponse review(Long actorId, Long targetId, String approval, String event) {
    lockAdministration();
    requireAdmin(actorId);
    User target = lockedUser(targetId);
    var roles = accounts.roles(targetId);
    if (!"PENDING".equals(target.approvalStatus())
        || !(roles.contains("ADMIN") || roles.contains("MODERATOR"))) {
      throw new AppException(ErrorCode.NOT_PENDING);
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

  private void requireAdmin(Long actorId) {
    User actor = accounts.findById(actorId).orElseThrow(AppException::unauthorized);
    if (!actor.canAuthenticate()
        || !"APPROVED".equals(actor.approvalStatus())
        || !accounts.roles(actorId).contains("ADMIN")) {
      throw new AppException(ErrorCode.FORBIDDEN, "An active approved ADMIN is required");
    }
  }

  private User lockedUser(Long id) {
    return accounts.findByIdForUpdate(id).orElseThrow(this::notFound);
  }

  private AccountResponse response(Long id) {
    User user = accounts.findById(id).orElseThrow(this::notFound);
    return mapper.toResponse(user, accounts.roles(id));
  }

  private UserPageResponse page(Long actorId, UserListQuery query) {
    long total = administration.count(query, actorId);
    var content = administration.list(query, actorId).stream().map(mapper::toResponse).toList();
    long pages = total / query.size() + (total % query.size() == 0 ? 0 : 1);
    return new UserPageResponse(content, query.page(), query.size(), total, pages);
  }

  private AppException notFound() {
    return new AppException(ErrorCode.USER_NOT_FOUND);
  }
}
