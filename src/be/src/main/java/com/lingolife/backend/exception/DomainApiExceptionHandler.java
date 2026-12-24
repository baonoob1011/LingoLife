package com.lingolife.backend.exception;

import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.common.dto.response.FieldErrorDetail;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.DomainException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

/**
 * Standardized {@link ApiResponse} error mapping for NPC, Learning, and Dialogue controllers backed
 * by {@link ErrorCode}.
 */
@RestControllerAdvice(
    basePackages = {
      "com.lingolife.backend.npc.controller",
      "com.lingolife.backend.learning.controller",
      "com.lingolife.backend.dialogue.controller"
    })
public class DomainApiExceptionHandler {
  private static final Logger LOG = LoggerFactory.getLogger(DomainApiExceptionHandler.class);

  @ExceptionHandler(DomainException.class)
  ResponseEntity<ApiResponse<Void>> handleDomain(DomainException ex) {
    return ApiResponse.<Void>error(ex.getErrorCode(), ex.getMessage()).toResponseEntity();
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  ResponseEntity<ApiResponse<Void>> handleValidation(MethodArgumentNotValidException ex) {
    List<FieldErrorDetail> details =
        ex.getBindingResult().getFieldErrors().stream()
            .map(err -> new FieldErrorDetail(err.getField(), err.getDefaultMessage()))
            .toList();
    return ApiResponse.<Void>error(
            ErrorCode.VALIDATION_ERROR, ErrorCode.VALIDATION_ERROR.getMessage(), details)
        .toResponseEntity();
  }

  @ExceptionHandler(HandlerMethodValidationException.class)
  ResponseEntity<ApiResponse<Void>> handleMethodValidation(HandlerMethodValidationException ex) {
    List<FieldErrorDetail> details =
        ex.getParameterValidationResults().stream()
            .flatMap(
                res ->
                    res.getResolvableErrors().stream()
                        .map(
                            err ->
                                new FieldErrorDetail(
                                    res.getMethodParameter().getParameterName(),
                                    err.getDefaultMessage())))
            .toList();
    return ApiResponse.<Void>error(
            ErrorCode.VALIDATION_ERROR, ErrorCode.VALIDATION_ERROR.getMessage(), details)
        .toResponseEntity();
  }

  @ExceptionHandler(MissingServletRequestParameterException.class)
  ResponseEntity<ApiResponse<Void>> handleMissingParam(MissingServletRequestParameterException ex) {
    FieldErrorDetail detail =
        new FieldErrorDetail(ex.getParameterName(), "required query parameter is missing");
    return ApiResponse.<Void>error(
            ErrorCode.MISSING_PARAMETER, ErrorCode.MISSING_PARAMETER.getMessage(), List.of(detail))
        .toResponseEntity();
  }

  @ExceptionHandler({
    HttpMessageNotReadableException.class,
    MethodArgumentTypeMismatchException.class
  })
  ResponseEntity<ApiResponse<Void>> handleBadPayload() {
    return ApiResponse.<Void>error(ErrorCode.MALFORMED_REQUEST).toResponseEntity();
  }

  @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
  ResponseEntity<ApiResponse<Void>> handleMethodNotAllowed() {
    return ApiResponse.<Void>error(ErrorCode.METHOD_NOT_ALLOWED).toResponseEntity();
  }

  @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
  ResponseEntity<ApiResponse<Void>> handleUnsupportedMediaType() {
    return ApiResponse.<Void>error(ErrorCode.UNSUPPORTED_MEDIA_TYPE).toResponseEntity();
  }

  @ExceptionHandler({
    ObjectOptimisticLockingFailureException.class,
    DataIntegrityViolationException.class
  })
  ResponseEntity<ApiResponse<Void>> handleConcurrencyConflict(Exception ex) {
    LOG.warn("Concurrent modification or integrity conflict: {}", ex.getMessage());
    return ApiResponse.<Void>error(ErrorCode.CONCURRENT_MODIFICATION).toResponseEntity();
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<ApiResponse<Void>> handleUnexpected(Exception ex) {
    LOG.error("Unhandled exception in domain API", ex);
    return ApiResponse.<Void>error(ErrorCode.INTERNAL_ERROR).toResponseEntity();
  }
}
