package com.lingolife.backend.auth.exception;

import com.lingolife.backend.auth.dto.response.AuthError;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice(basePackages = "com.lingolife.backend.auth.controller")
public class AuthExceptionHandler {
  @ExceptionHandler(AuthException.class)
  ResponseEntity<AuthError> auth(AuthException error) {
    return ResponseEntity.status(error.status())
        .body(new AuthError(error.code(), error.getMessage()));
  }

  @ExceptionHandler(DuplicateKeyException.class)
  ResponseEntity<AuthError> duplicate() {
    return ResponseEntity.status(HttpStatus.CONFLICT)
        .body(new AuthError("ACCOUNT_EXISTS", "Email or username is already registered"));
  }

  @ExceptionHandler({
    MethodArgumentNotValidException.class,
    HttpMessageNotReadableException.class,
    MethodArgumentTypeMismatchException.class,
    HandlerMethodValidationException.class
  })
  ResponseEntity<AuthError> invalid() {
    return ResponseEntity.badRequest()
        .body(new AuthError("INVALID_REQUEST", "Invalid request fields"));
  }
}
