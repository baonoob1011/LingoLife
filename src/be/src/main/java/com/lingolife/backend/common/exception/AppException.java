package com.lingolife.backend.common.exception;

import com.lingolife.backend.common.enums.ErrorCode;
import java.util.Objects;
import lombok.Getter;
import org.springframework.http.HttpStatus;

/** Single unified application exception covering all modules, backed by {@link ErrorCode}. */
@Getter
public class AppException extends RuntimeException {
  private final ErrorCode errorCode;

  public AppException(ErrorCode errorCode) {
    super(Objects.requireNonNull(errorCode, "errorCode").getMessage());
    this.errorCode = errorCode;
  }

  public AppException(ErrorCode errorCode, String detailMessage) {
    super(resolveMessage(Objects.requireNonNull(errorCode, "errorCode"), detailMessage));
    this.errorCode = errorCode;
  }

  public AppException(ErrorCode errorCode, Throwable cause) {
    super(Objects.requireNonNull(errorCode, "errorCode").getMessage(), cause);
    this.errorCode = errorCode;
  }

  public AppException(ErrorCode errorCode, String detailMessage, Throwable cause) {
    super(resolveMessage(Objects.requireNonNull(errorCode, "errorCode"), detailMessage), cause);
    this.errorCode = errorCode;
  }

  public HttpStatus getStatus() {
    return errorCode.getStatus();
  }

  public String getCode() {
    return errorCode.getCode();
  }

  public static AppException of(ErrorCode errorCode) {
    return new AppException(errorCode);
  }

  public static AppException of(ErrorCode errorCode, String detailMessage) {
    return new AppException(errorCode, detailMessage);
  }

  public static AppException unauthorized() {
    return new AppException(ErrorCode.UNAUTHORIZED);
  }

  private static String resolveMessage(ErrorCode errorCode, String detailMessage) {
    return detailMessage == null || detailMessage.isBlank()
        ? errorCode.getMessage()
        : detailMessage;
  }
}
