package com.lingolife.backend.common.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

/** Centralized system-wide error codes mapping default message and HTTP status from one enum. */
@Getter
@RequiredArgsConstructor
public enum ErrorCode {

  // Common / HTTP / Request
  VALIDATION_ERROR("Dữ liệu yêu cầu không hợp lệ", HttpStatus.BAD_REQUEST),
  MISSING_PARAMETER("Thiếu tham số bắt buộc trong yêu cầu", HttpStatus.BAD_REQUEST),
  MALFORMED_REQUEST("Định dạng dữ liệu hoặc tham số không hợp lệ", HttpStatus.BAD_REQUEST),
  INVALID_REQUEST("Yêu cầu không hợp lệ", HttpStatus.BAD_REQUEST),
  RESOURCE_NOT_FOUND("Không tìm thấy tài nguyên yêu cầu", HttpStatus.NOT_FOUND),
  METHOD_NOT_ALLOWED("Phương thức HTTP không được hỗ trợ", HttpStatus.METHOD_NOT_ALLOWED),
  UNSUPPORTED_MEDIA_TYPE(
      "Định dạng Content-Type không được hỗ trợ", HttpStatus.UNSUPPORTED_MEDIA_TYPE),
  CONCURRENT_MODIFICATION(
      "Dữ liệu vừa được cập nhật đồng thời, vui lòng thử lại", HttpStatus.CONFLICT),
  INTERNAL_ERROR("Đã xảy ra lỗi hệ thống, vui lòng thử lại sau", HttpStatus.INTERNAL_SERVER_ERROR),

  // Auth / Security / Account Administration
  UNAUTHORIZED("Invalid credentials or session", HttpStatus.UNAUTHORIZED),
  FORBIDDEN("Request is not permitted", HttpStatus.FORBIDDEN),
  ACCOUNT_NOT_REGISTERED(
      "Enroll your Keycloak identity with /api/auth/enroll first", HttpStatus.FORBIDDEN),
  USER_NOT_FOUND("User not found", HttpStatus.NOT_FOUND),
  ACCOUNT_EXISTS("Email or username is already registered", HttpStatus.CONFLICT),
  USERNAME_EXISTS("Username is already in use", HttpStatus.CONFLICT),
  LAST_ADMIN("Cannot disable the last active administrator", HttpStatus.CONFLICT),
  SELF_STATUS_CHANGE("Administrators cannot disable their own account", HttpStatus.CONFLICT),
  NOT_PENDING("Only pending ADMIN or MODERATOR accounts can be reviewed", HttpStatus.CONFLICT),
  IDENTITY_REQUEST_REJECTED(
      "Keycloak rejected the account fields; check realm user-profile settings",
      HttpStatus.BAD_REQUEST),
  IDENTITY_PROFILE_INVALID(
      "Keycloak profile must contain a valid email, username and display name",
      HttpStatus.BAD_REQUEST),
  IDENTITY_PROVIDER_UNAVAILABLE("Identity provider is unavailable", HttpStatus.SERVICE_UNAVAILABLE),
  EMAIL_VERIFICATION_SEND_FAILED(
      "Could not send the verification email; check Keycloak SMTP and client permissions",
      HttpStatus.SERVICE_UNAVAILABLE),

  // NPC
  NPC_NOT_FOUND("Không tìm thấy nhân viên NPC đang hoạt động", HttpStatus.NOT_FOUND),

  // Conversation / AI
  CONVERSATION_NOT_FOUND("Không tìm thấy phiên hội thoại", HttpStatus.NOT_FOUND),
  CONVERSATION_ALREADY_CLOSED("Phiên hội thoại đã kết thúc", HttpStatus.CONFLICT),
  AI_RATE_LIMIT_EXCEEDED(
      "Bạn đang hỏi quá nhanh, vui lòng đợi vài giây rồi thử lại", HttpStatus.TOO_MANY_REQUESTS),

  // Learning
  SCENARIO_NOT_FOUND("Không tìm thấy kịch bản học tập", HttpStatus.NOT_FOUND),
  LEARNING_SESSION_NOT_FOUND("Không tìm thấy phiên học tập", HttpStatus.NOT_FOUND),
  PRONUNCIATION_SCORE_REQUIRED(
      "Phản hồi phát âm cần dữ liệu chấm điểm giọng nói hợp lệ", HttpStatus.BAD_REQUEST),

  // Dialogue
  NPC_IDENTIFIER_REQUIRED(
      "Cần cung cấp npcId hoặc npcCode để bắt đầu hội thoại", HttpStatus.BAD_REQUEST),
  INVALID_DIALOGUE_MODE("Chế độ COACH cần gọi qua endpoint /coach riêng", HttpStatus.BAD_REQUEST);

  private final String message;
  private final HttpStatus status;

  public String getCode() {
    return name();
  }
}
