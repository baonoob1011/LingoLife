package com.lingolife.backend.common.enums;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/** Centralized system-wide error codes mapping default message and HTTP status from one enum. */
@Getter
public enum ErrorCode {

  // Common / HTTP / Request
  VALIDATION_ERROR("Dữ liệu yêu cầu không hợp lệ", HttpStatus.BAD_REQUEST),
  MISSING_PARAMETER("Thiếu tham số bắt buộc trong yêu cầu", HttpStatus.BAD_REQUEST),
  MALFORMED_REQUEST("Định dạng dữ liệu hoặc tham số không hợp lệ", HttpStatus.BAD_REQUEST),
  INVALID_REQUEST("Yêu cầu không hợp lệ", HttpStatus.BAD_REQUEST),
  RESOURCE_NOT_FOUND("Không tìm thấy tài nguyên yêu cầu", HttpStatus.NOT_FOUND),
  STORE_CONFLICT("Store operation conflicts with the current state", HttpStatus.CONFLICT),
  METHOD_NOT_ALLOWED("Phương thức HTTP không được hỗ trợ", HttpStatus.METHOD_NOT_ALLOWED),
  UNSUPPORTED_MEDIA_TYPE(
      "Định dạng Content-Type không được hỗ trợ", HttpStatus.UNSUPPORTED_MEDIA_TYPE),
  CONCURRENT_MODIFICATION(
      "Dữ liệu vừa được cập nhật đồng thời, vui lòng thử lại", HttpStatus.CONFLICT),
  INTERNAL_ERROR("Đã xảy ra lỗi hệ thống, vui lòng thử lại sau", HttpStatus.INTERNAL_SERVER_ERROR),

  // Auth / Security / Account Administration
  UNAUTHORIZED("Invalid credentials or session", HttpStatus.UNAUTHORIZED),
  FORBIDDEN("Request is not permitted", HttpStatus.FORBIDDEN),
  ACCOUNT_NOT_REGISTERED("Account is not linked to Cognito", HttpStatus.FORBIDDEN),
  USER_NOT_FOUND("User not found", HttpStatus.NOT_FOUND),
  ACCOUNT_EXISTS("Email or username is already registered", HttpStatus.CONFLICT),
  USERNAME_EXISTS("Username is already in use", HttpStatus.CONFLICT),
  LAST_ADMIN("Cannot disable the last active administrator", HttpStatus.CONFLICT),
  SELF_STATUS_CHANGE("Administrators cannot disable their own account", HttpStatus.CONFLICT),
  NOT_PENDING("Only pending ADMIN or MODERATOR accounts can be reviewed", HttpStatus.CONFLICT),
  IDENTITY_REQUEST_REJECTED("Cognito rejected the account fields", HttpStatus.BAD_REQUEST),
  IDENTITY_PROFILE_INVALID(
      "Identity profile must contain a valid email, username and display name",
      HttpStatus.BAD_REQUEST),
  IDENTITY_PROVIDER_UNAVAILABLE("Identity provider is unavailable", HttpStatus.SERVICE_UNAVAILABLE),
  EMAIL_VERIFICATION_SEND_FAILED(
      "Could not send the verification email", HttpStatus.SERVICE_UNAVAILABLE),

  AUTH_TOKEN_CONFIGURATION_INVALID(
      "Auth token lifetimes must be positive and refresh lifetime must not exceed session lifetime",
      INTERNAL_ERROR),
  REGISTRATION_ROLE_MISSING(INTERNAL_ERROR.getMessage(), INTERNAL_ERROR),
  ADMIN_ROLE_MISSING(INTERNAL_ERROR.getMessage(), INTERNAL_ERROR),
  ACCOUNT_ISSUER_MISMATCH(INTERNAL_ERROR.getMessage(), INTERNAL_ERROR),
  ACCOUNT_IDENTITY_EXISTS(
      "Email or username is already registered; identities are never linked by email alone",
      ACCOUNT_EXISTS),
  PENDING_FILTER_REQUIRED("Pending list requires PENDING approval status", INVALID_REQUEST),
  APPROVED_ADMIN_REQUIRED("An active approved ADMIN is required", FORBIDDEN),
  IDENTITY_CLIENT_UNAVAILABLE(
      "Identity provider is unavailable or its client permissions are not configured",
      IDENTITY_PROVIDER_UNAVAILABLE),
  BOOTSTRAP_ROLE_MISSING("ADMIN role is missing; check the startup schema seed", INTERNAL_ERROR),
  BOOTSTRAP_CONFIGURATION_INVALID(
      "Invalid bootstrap admin configuration; use the registration field and password requirements",
      INTERNAL_ERROR),
  BOOTSTRAP_ROLE_ASSIGNMENT_FAILED("Could not assign the bootstrap ADMIN role", INTERNAL_ERROR),
  BOOTSTRAP_MIGRATION_REQUIRED(
      "Existing local administrator requires explicit migration with matching bootstrap credentials",
      INTERNAL_ERROR),
  BOOTSTRAP_IDENTITY_MISMATCH(
      "Bootstrap identity subject does not match configured administrator", INTERNAL_ERROR),
  BOOTSTRAP_ACCOUNT_CONFLICT(
      "Bootstrap admin email or username is already in use; choose unused credentials. Existing users are never promoted automatically",
      INTERNAL_ERROR),

  // World / Character / Multiplayer
  SPAWN_POINT_NOT_CONFIGURED(
      "No valid PLAYER_ENTRY spawn point is configured for an active scene and world",
      HttpStatus.INTERNAL_SERVER_ERROR),
  AVATAR_NOT_FOUND("Selected avatar is not available", HttpStatus.NOT_FOUND),
  SCENE_NOT_FOUND("Requested scene does not exist or is inactive", HttpStatus.NOT_FOUND),
  INVALID_SCENE_TRANSITION(
      "Scene transition is not allowed from current location", HttpStatus.BAD_REQUEST),
  VERIFICATION_CODE_INVALID("Invalid or expired verification code", HttpStatus.BAD_REQUEST),
  RATE_LIMIT_EXCEEDED("Too many requests, please wait and try again", HttpStatus.TOO_MANY_REQUESTS);

  private final String message;
  private final HttpStatus status;
  private final String code;

  ErrorCode(String message, HttpStatus status) {
    this.message = message;
    this.status = status;
    this.code = name();
  }

  ErrorCode(String message, ErrorCode canonical) {
    this.message = message;
    this.status = canonical.getStatus();
    this.code = canonical.getCode();
  }

  public String getCode() {
    return code;
  }
}
