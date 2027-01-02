package com.lingolife.backend.common.exception;

import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.common.dto.response.FieldErrorDetail;
import com.lingolife.backend.common.enums.ErrorCode;
import jakarta.validation.ConstraintViolationException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AliasExistsException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CodeDeliveryFailureException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CodeMismatchException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ExpiredCodeException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ForbiddenException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.InvalidParameterException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.InvalidPasswordException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.LimitExceededException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.NotAuthorizedException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.PasswordResetRequiredException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.TooManyFailedAttemptsException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.TooManyRequestsException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UnauthorizedException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserLambdaValidationException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotConfirmedException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UsernameExistsException;

/**
 * Single system-wide exception handler translating all application, validation, security,
 * persistence, and unexpected errors into the standardized {@link ApiResponse} envelope.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {
  private static final Logger LOG = LoggerFactory.getLogger(GlobalExceptionHandler.class);

  @ExceptionHandler(AppException.class)
  public ResponseEntity<ApiResponse<Void>> handleAppException(AppException ex) {
    return ApiResponse.<Void>error(ex.getErrorCode(), ex.getMessage()).toResponseEntity();
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ResponseEntity<ApiResponse<Void>> handleValidation(MethodArgumentNotValidException ex) {
    List<FieldErrorDetail> details =
        ex.getBindingResult().getFieldErrors().stream()
            .map(err -> new FieldErrorDetail(err.getField(), err.getDefaultMessage()))
            .toList();
    return ApiResponse.<Void>error(
            ErrorCode.VALIDATION_ERROR, ErrorCode.VALIDATION_ERROR.getMessage(), details)
        .toResponseEntity();
  }

  @ExceptionHandler(HandlerMethodValidationException.class)
  public ResponseEntity<ApiResponse<Void>> handleMethodValidation(
      HandlerMethodValidationException ex) {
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

  @ExceptionHandler(ConstraintViolationException.class)
  public ResponseEntity<ApiResponse<Void>> handleConstraintViolation(
      ConstraintViolationException ex) {
    List<FieldErrorDetail> details =
        ex.getConstraintViolations().stream()
            .map(v -> new FieldErrorDetail(v.getPropertyPath().toString(), v.getMessage()))
            .toList();
    return ApiResponse.<Void>error(
            ErrorCode.VALIDATION_ERROR, ErrorCode.VALIDATION_ERROR.getMessage(), details)
        .toResponseEntity();
  }

  @ExceptionHandler(MissingServletRequestParameterException.class)
  public ResponseEntity<ApiResponse<Void>> handleMissingParam(
      MissingServletRequestParameterException ex) {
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
  public ResponseEntity<ApiResponse<Void>> handleBadPayload() {
    return ApiResponse.<Void>error(ErrorCode.MALFORMED_REQUEST).toResponseEntity();
  }

  @ExceptionHandler(NoResourceFoundException.class)
  public ResponseEntity<ApiResponse<Void>> handleNoResource() {
    return ApiResponse.<Void>error(ErrorCode.RESOURCE_NOT_FOUND).toResponseEntity();
  }

  @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
  public ResponseEntity<ApiResponse<Void>> handleMethodNotAllowed() {
    return ApiResponse.<Void>error(ErrorCode.METHOD_NOT_ALLOWED).toResponseEntity();
  }

  @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
  public ResponseEntity<ApiResponse<Void>> handleUnsupportedMediaType() {
    return ApiResponse.<Void>error(ErrorCode.UNSUPPORTED_MEDIA_TYPE).toResponseEntity();
  }

  @ExceptionHandler(AuthenticationException.class)
  public ResponseEntity<ApiResponse<Void>> handleAuthentication() {
    return ApiResponse.<Void>error(ErrorCode.UNAUTHORIZED).toResponseEntity();
  }

  @ExceptionHandler(AccessDeniedException.class)
  public ResponseEntity<ApiResponse<Void>> handleAccessDenied() {
    return ApiResponse.<Void>error(ErrorCode.FORBIDDEN).toResponseEntity();
  }

  @ExceptionHandler(IllegalArgumentException.class)
  public ResponseEntity<ApiResponse<Void>> handleIllegalArgument(IllegalArgumentException ex) {
    String message =
        ex.getMessage() != null && !ex.getMessage().isBlank()
            ? ex.getMessage()
            : ErrorCode.INVALID_REQUEST.getMessage();
    return ApiResponse.<Void>error(ErrorCode.INVALID_REQUEST, message).toResponseEntity();
  }

  @ExceptionHandler({
    NotAuthorizedException.class,
    UserNotFoundException.class,
    UnauthorizedException.class
  })
  public ResponseEntity<ApiResponse<Void>> handleCognitoUnauthorized() {
    return ApiResponse.<Void>error(ErrorCode.UNAUTHORIZED).toResponseEntity();
  }

  @ExceptionHandler({UsernameExistsException.class, AliasExistsException.class})
  public ResponseEntity<ApiResponse<Void>> handleCognitoUsernameExists() {
    return ApiResponse.<Void>error(ErrorCode.ACCOUNT_EXISTS).toResponseEntity();
  }

  @ExceptionHandler({CodeMismatchException.class, ExpiredCodeException.class})
  public ResponseEntity<ApiResponse<Void>> handleCognitoVerificationCode() {
    return ApiResponse.<Void>error(ErrorCode.VERIFICATION_CODE_INVALID).toResponseEntity();
  }

  @ExceptionHandler(CodeDeliveryFailureException.class)
  public ResponseEntity<ApiResponse<Void>> handleCognitoCodeDeliveryFailure(
      CodeDeliveryFailureException ex) {
    LOG.warn("Cognito failed to deliver verification code: {}", extractCognitoDetail(ex));
    return ApiResponse.<Void>error(ErrorCode.EMAIL_VERIFICATION_SEND_FAILED).toResponseEntity();
  }

  @ExceptionHandler({
    LimitExceededException.class,
    TooManyRequestsException.class,
    TooManyFailedAttemptsException.class
  })
  public ResponseEntity<ApiResponse<Void>> handleCognitoRateLimited() {
    return ApiResponse.<Void>error(ErrorCode.RATE_LIMIT_EXCEEDED).toResponseEntity();
  }

  @ExceptionHandler({
    InvalidParameterException.class,
    InvalidPasswordException.class,
    UserLambdaValidationException.class
  })
  public ResponseEntity<ApiResponse<Void>> handleCognitoBadRequest(
      CognitoIdentityProviderException ex) {
    String detail = extractCognitoDetail(ex);
    LOG.warn("Cognito rejected request: {}", detail);
    String message =
        detail != null && !detail.isBlank()
            ? detail
            : ErrorCode.IDENTITY_REQUEST_REJECTED.getMessage();
    return ApiResponse.<Void>error(ErrorCode.IDENTITY_REQUEST_REJECTED, message).toResponseEntity();
  }

  @ExceptionHandler({
    UserNotConfirmedException.class,
    PasswordResetRequiredException.class,
    ForbiddenException.class
  })
  public ResponseEntity<ApiResponse<Void>> handleCognitoAccountState(
      CognitoIdentityProviderException ex) {
    String detail = extractCognitoDetail(ex);
    String message =
        detail != null && !detail.isBlank() ? detail : ErrorCode.FORBIDDEN.getMessage();
    return ApiResponse.<Void>error(ErrorCode.FORBIDDEN, message).toResponseEntity();
  }

  @ExceptionHandler({CognitoIdentityProviderException.class, SdkClientException.class})
  public ResponseEntity<ApiResponse<Void>> handleCognitoUnavailable(RuntimeException ex) {
    LOG.warn("Cognito unavailable: {}", ex.getMessage());
    return ApiResponse.<Void>error(ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE).toResponseEntity();
  }

  private static String extractCognitoDetail(CognitoIdentityProviderException ex) {
    if (ex == null) {
      return null;
    }
    String detail = ex.awsErrorDetails() != null ? ex.awsErrorDetails().errorMessage() : null;
    return (detail != null && !detail.isBlank()) ? detail : ex.getMessage();
  }

  @ExceptionHandler(DuplicateKeyException.class)
  public ResponseEntity<ApiResponse<Void>> handleDuplicateKey() {
    return ApiResponse.<Void>error(ErrorCode.ACCOUNT_EXISTS).toResponseEntity();
  }

  @ExceptionHandler({
    ObjectOptimisticLockingFailureException.class,
    DataIntegrityViolationException.class
  })
  public ResponseEntity<ApiResponse<Void>> handleConcurrencyConflict(Exception ex) {
    LOG.warn("Concurrent modification or integrity conflict: {}", ex.getMessage());
    return ApiResponse.<Void>error(ErrorCode.CONCURRENT_MODIFICATION).toResponseEntity();
  }

  @ExceptionHandler(ResponseStatusException.class)
  public ResponseEntity<ApiResponse<Void>> handleResponseStatus(ResponseStatusException ex) {
    HttpStatus status = HttpStatus.resolve(ex.getStatusCode().value());
    HttpStatus resolved = status != null ? status : HttpStatus.INTERNAL_SERVER_ERROR;
    String message =
        ex.getReason() != null && !ex.getReason().isBlank()
            ? ex.getReason()
            : resolved.getReasonPhrase();
    LOG.warn("Request failed with {}: {}", resolved.value(), message);
    return ApiResponse.<Void>error(resolved, resolved.name(), message).toResponseEntity();
  }

  @ExceptionHandler(Exception.class)
  public ResponseEntity<ApiResponse<Void>> handleUnexpected(Exception ex) {
    LOG.error("Unhandled exception", ex);
    return ApiResponse.<Void>error(ErrorCode.INTERNAL_ERROR).toResponseEntity();
  }
}
