package com.lingolife.backend.auth.service.impl;

import com.lingolife.backend.auth.domain.User;
import com.lingolife.backend.auth.dto.request.UserListQuery;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import com.lingolife.backend.auth.dto.response.UserPageResponse;
import com.lingolife.backend.auth.enums.AccountRole;
import com.lingolife.backend.auth.enums.AccountStatus;
import com.lingolife.backend.auth.enums.ApprovalStatus;
import com.lingolife.backend.auth.enums.SecurityAuditEvent;
import com.lingolife.backend.auth.enums.SessionRevokeReason;
import com.lingolife.backend.auth.infrastructure.KeycloakClient;
import com.lingolife.backend.auth.infrastructure.persistence.AccountPersistence;
import com.lingolife.backend.auth.infrastructure.persistence.AdminUserPersistence;
import com.lingolife.backend.auth.mapper.AccountMapper;
import com.lingolife.backend.auth.service.AdminUserService;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminUserServiceImpl implements AdminUserService {
  private final AccountPersistence accounts;
  private final AdminUserPersistence administration;
  private final AccountMapper mapper;
  private final KeycloakClient keycloak;

  public AdminUserServiceImpl(
      AccountPersistence accounts,
      AdminUserPersistence administration,
      AccountMapper mapper,
      ObjectProvider<KeycloakClient> keycloak) {
    this.accounts = accounts;
    this.administration = administration;
    this.mapper = mapper;
    this.keycloak = keycloak.getIfAvailable();
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  @Override
  public UserPageResponse list(Long actorId, UserListQuery query) {
    requireAdmin(actorId);
    return page(actorId, query);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  @Override
  public UserPageResponse pending(Long actorId, UserListQuery query) {
    requireAdmin(actorId);
    if (query.approvalStatus() != null
        && !ApprovalStatus.PENDING.name().equals(query.approvalStatus())) {
      throw new AppException(ErrorCode.PENDING_FILTER_REQUIRED);
    }
    return page(
        actorId,
        new UserListQuery(
            query.page(),
            query.size(),
            query.search(),
            query.role(),
            query.status(),
            ApprovalStatus.PENDING.name(),
            query.sort(),
            query.direction()));
  }

  @Transactional(readOnly = true)
  @Override
  public AccountResponse detail(Long actorId, Long targetId) {
    requireAdmin(actorId);
    return response(targetId);
  }

  @Transactional
  @Override
  public AccountResponse approve(Long actorId, Long targetId) {
    return review(actorId, targetId, ApprovalStatus.APPROVED, SecurityAuditEvent.ACCOUNT_APPROVED);
  }

  @Transactional
  @Override
  public AccountResponse reject(Long actorId, Long targetId) {
    return review(actorId, targetId, ApprovalStatus.REJECTED, SecurityAuditEvent.ACCOUNT_REJECTED);
  }

  @Transactional
  @Override
  public AccountResponse changeStatus(Long actorId, Long targetId, String status) {
    lockAdministration();
    requireAdmin(actorId);
    User target = lockedUser(targetId);
    if (status.equals(target.status())) {
      return response(targetId);
    }
    if (!AccountStatus.ACTIVE.name().equals(status)) {
      boolean activeAdmin =
          AccountStatus.ACTIVE.name().equals(target.status())
              && ApprovalStatus.APPROVED.name().equals(target.approvalStatus())
              && accounts.roles(targetId).contains(AccountRole.ADMIN.name());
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
    if (!AccountStatus.ACTIVE.name().equals(status)) {
      administration.revokeSessions(targetId, now, SessionRevokeReason.STATUS_CHANGED.name());
    }
    administration.audit(
        actorId, targetId, SecurityAuditEvent.ACCOUNT_STATUS_CHANGED.name(), status, now);
    return response(targetId);
  }

  private AccountResponse review(
      Long actorId, Long targetId, ApprovalStatus approval, SecurityAuditEvent event) {
    lockAdministration();
    requireAdmin(actorId);
    User target = lockedUser(targetId);
    var roles = accounts.roles(targetId);
    if (!ApprovalStatus.PENDING.name().equals(target.approvalStatus())
        || !(roles.contains(AccountRole.ADMIN.name())
            || roles.contains(AccountRole.MODERATOR.name()))) {
      throw new AppException(ErrorCode.NOT_PENDING);
    }
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    administration.updateApproval(targetId, approval.name(), now);
    syncIdentity(target, target.status(), approval.name());
    if (approval == ApprovalStatus.REJECTED) {
      administration.revokeSessions(targetId, now, SessionRevokeReason.APPROVAL_REJECTED.name());
    }
    administration.audit(actorId, targetId, event.name(), approval.name(), now);
    return response(targetId);
  }

  private void syncIdentity(User target, String status, String approval) {
    if (keycloak == null || target.identitySubject() == null) {
      return;
    }
    if (!keycloak.issuer().equals(target.identityIssuer())) {
      throw new AppException(ErrorCode.ACCOUNT_ISSUER_MISMATCH);
    }
    boolean enabled =
        AccountStatus.ACTIVE.name().equals(status)
            && (ApprovalStatus.APPROVED.name().equals(approval)
                || ApprovalStatus.NOT_REQUIRED.name().equals(approval)
                || ApprovalStatus.PENDING.name().equals(approval));
    keycloak.setEnabled(target.identitySubject(), enabled);
  }

  private void lockAdministration() {
    if (!accounts.lockRole(AccountRole.ADMIN.name())) {
      throw new AppException(ErrorCode.ADMIN_ROLE_MISSING);
    }
  }

  private void requireAdmin(Long actorId) {
    User actor = accounts.findById(actorId).orElseThrow(AppException::unauthorized);
    if (!actor.canAuthenticate()
        || !ApprovalStatus.APPROVED.name().equals(actor.approvalStatus())
        || !accounts.roles(actorId).contains(AccountRole.ADMIN.name())) {
      throw new AppException(ErrorCode.APPROVED_ADMIN_REQUIRED);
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
