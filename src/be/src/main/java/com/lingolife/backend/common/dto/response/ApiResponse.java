package com.lingolife.backend.common.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.lingolife.backend.common.enums.ApiCode;
import com.lingolife.backend.common.enums.ErrorCode;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

/**
 * Standard JSON envelope for REST controller responses.
 *
 * @param <T> payload type returned in {@code data} on success
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiResponse<T>(
    boolean success,
    int status,
    String code,
    String message,
    T data,
    List<FieldErrorDetail> errors,
    Instant timestamp) {

  public static <T> ApiResponse<T> ok(T data) {
    return ok(data, HttpStatus.OK.getReasonPhrase());
  }

  public static <T> ApiResponse<T> ok(T data, String message) {
    return new ApiResponse<>(
        true, HttpStatus.OK.value(), ApiCode.OK, message, data, null, Instant.now());
  }

  public static <T> ApiResponse<T> created(T data) {
    return created(data, HttpStatus.CREATED.getReasonPhrase());
  }

  public static <T> ApiResponse<T> created(T data, String message) {
    return new ApiResponse<>(
        true, HttpStatus.CREATED.value(), ApiCode.CREATED, message, data, null, Instant.now());
  }

  public static ApiResponse<Void> message(String message) {
    return new ApiResponse<>(
        true, HttpStatus.OK.value(), ApiCode.OK, message, null, null, Instant.now());
  }

  public static <T> ApiResponse<T> error(HttpStatus status, String code, String message) {
    return error(status, code, message, null);
  }

  public static <T> ApiResponse<T> error(
      HttpStatus status, String code, String message, List<FieldErrorDetail> errors) {
    List<FieldErrorDetail> safeErrors =
        errors == null || errors.isEmpty() ? null : List.copyOf(errors);
    return new ApiResponse<>(false, status.value(), code, message, null, safeErrors, Instant.now());
  }

  public static <T> ApiResponse<T> error(ErrorCode errorCode) {
    return error(errorCode.getStatus(), errorCode.getCode(), errorCode.getMessage(), null);
  }

  public static <T> ApiResponse<T> error(ErrorCode errorCode, String message) {
    String resolved = (message == null || message.isBlank()) ? errorCode.getMessage() : message;
    return error(errorCode.getStatus(), errorCode.getCode(), resolved, null);
  }

  public static <T> ApiResponse<T> error(
      ErrorCode errorCode, String message, List<FieldErrorDetail> errors) {
    String resolved = (message == null || message.isBlank()) ? errorCode.getMessage() : message;
    return error(errorCode.getStatus(), errorCode.getCode(), resolved, errors);
  }

  public ResponseEntity<ApiResponse<T>> toResponseEntity() {
    return ResponseEntity.status(status).body(this);
  }
}
