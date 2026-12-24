package com.lingolife.backend.auth.enums;

public enum ApprovalStatus {
  NOT_REQUIRED,
  PENDING,
  APPROVED,
  REJECTED;

  public static ApprovalStatus initialFor(String role) {
    return AccountRole.USER.name().equals(role) ? NOT_REQUIRED : PENDING;
  }

  public static boolean permitsAuthentication(String approval) {
    return NOT_REQUIRED.name().equals(approval) || APPROVED.name().equals(approval);
  }
}
