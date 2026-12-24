package com.lingolife.backend.grabbike.exception;

import org.springframework.http.HttpStatus;

public class GrabBikeException extends RuntimeException {
  private final HttpStatus status;

  public GrabBikeException(HttpStatus status, String message) {
    super(message);
    this.status = status;
  }

  public HttpStatus getStatus() {
    return status;
  }
}
