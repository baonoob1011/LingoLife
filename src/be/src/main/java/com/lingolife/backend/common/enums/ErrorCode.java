package com.lingolife.backend.common.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;

/** Centralized domain and technical error codes mapping message + HTTP status from one enum. */
@Getter
@RequiredArgsConstructor
public enum ErrorCode {

  // Common / request
  VALIDATION_ERROR("Dữ liệu yêu cầu không hợp lệ", HttpStatus.BAD_REQUEST),
  MISSING_PARAMETER("Thiếu tham số bắt buộc trong yêu cầu", HttpStatus.BAD_REQUEST),
  MALFORMED_REQUEST("Định dạng dữ liệu hoặc tham số không hợp lệ", HttpStatus.BAD_REQUEST),
  METHOD_NOT_ALLOWED("Phương thức HTTP không được hỗ trợ", HttpStatus.METHOD_NOT_ALLOWED),
  UNSUPPORTED_MEDIA_TYPE(
      "Định dạng Content-Type không được hỗ trợ", HttpStatus.UNSUPPORTED_MEDIA_TYPE),
  CONCURRENT_MODIFICATION(
      "Dữ liệu vừa được cập nhật đồng thời, vui lòng thử lại", HttpStatus.CONFLICT),
  INTERNAL_ERROR("Đã xảy ra lỗi hệ thống, vui lòng thử lại sau", HttpStatus.INTERNAL_SERVER_ERROR),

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
