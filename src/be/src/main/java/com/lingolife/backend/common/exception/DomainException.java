package com.lingolife.backend.common.exception;

import com.lingolife.backend.common.enums.ErrorCode;
import org.springframework.http.HttpStatus;

/** Single unified domain exception backed by {@link ErrorCode}. */
public class DomainException extends RuntimeException {
  private final ErrorCode errorCode;

  public DomainException(ErrorCode errorCode) {
    super(errorCode.getMessage());
    this.errorCode = errorCode;
  }

  public DomainException(ErrorCode errorCode, String detailMessage) {
    super(
        detailMessage == null || detailMessage.isBlank() ? errorCode.getMessage() : detailMessage);
    this.errorCode = errorCode;
  }

  public ErrorCode getErrorCode() {
    return errorCode;
  }

  public HttpStatus getStatus() {
    return errorCode.getStatus();
  }

  public String getCode() {
    return errorCode.getCode();
  }
}
