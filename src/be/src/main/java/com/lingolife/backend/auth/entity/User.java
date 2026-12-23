package com.lingolife.backend.auth.entity;

import java.time.OffsetDateTime;
import java.util.UUID;

public record User(
    UUID id,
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
    return "ACTIVE".equals(status)
        && ("NOT_REQUIRED".equals(approvalStatus) || "APPROVED".equals(approvalStatus));
  }

  @Override
  public String toString() {
    return "User[id=" + id + "]";
  }
}
