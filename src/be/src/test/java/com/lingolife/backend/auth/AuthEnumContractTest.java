package com.lingolife.backend.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.lingolife.backend.auth.enums.AccountRole;
import com.lingolife.backend.auth.enums.ApprovalStatus;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class AuthEnumContractTest {
  @Test
  void privilegedRolesRequireApprovalAndOnlyApprovedAccountsCanAuthenticate() {
    assertEquals(ApprovalStatus.NOT_REQUIRED, ApprovalStatus.initialFor(AccountRole.USER.name()));
    assertEquals(ApprovalStatus.PENDING, ApprovalStatus.initialFor(AccountRole.ADMIN.name()));
    assertEquals(ApprovalStatus.PENDING, ApprovalStatus.initialFor(AccountRole.MODERATOR.name()));
    assertTrue(ApprovalStatus.permitsAuthentication(ApprovalStatus.NOT_REQUIRED.name()));
    assertTrue(ApprovalStatus.permitsAuthentication(ApprovalStatus.APPROVED.name()));
    assertFalse(ApprovalStatus.permitsAuthentication(ApprovalStatus.PENDING.name()));
    assertFalse(ApprovalStatus.permitsAuthentication(ApprovalStatus.REJECTED.name()));
    assertFalse(ApprovalStatus.permitsAuthentication(null));
  }

  @Test
  void specializedExceptionsPreserveExistingPublicCodesAndStatuses() {
    var exception = new AppException(ErrorCode.APPROVED_ADMIN_REQUIRED);
    assertEquals("FORBIDDEN", exception.getCode());
    assertEquals(HttpStatus.FORBIDDEN, exception.getStatus());
    assertEquals("An active approved ADMIN is required", exception.getMessage());
    assertEquals("INVALID_REQUEST", new AppException(ErrorCode.PENDING_FILTER_REQUIRED).getCode());
    assertEquals("ACCOUNT_EXISTS", new AppException(ErrorCode.ACCOUNT_IDENTITY_EXISTS).getCode());
    assertEquals("INTERNAL_ERROR", new AppException(ErrorCode.REGISTRATION_ROLE_MISSING).getCode());
  }
}
