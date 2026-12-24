package com.lingolife.backend.auth.domain;

import com.lingolife.backend.auth.enums.AccountStatus;
import com.lingolife.backend.auth.enums.ApprovalStatus;
import java.time.OffsetDateTime;

public record User(
    Long id,
    String email,
    String username,
    String passwordHash,
    String displayName,
    String status,
    String approvalStatus,
    boolean emailVerified,
    OffsetDateTime createdAt,
    String identityIssuer,
    String identitySubject) {
  public boolean canAuthenticate() {
    return AccountStatus.ACTIVE.name().equals(status)
        && ApprovalStatus.permitsAuthentication(approvalStatus);
  }

  @Override
  public String toString() {
    return "User[id=" + id + "]";
  }
}
