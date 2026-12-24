package com.lingolife.backend.common.exception;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.common.enums.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

class GlobalExceptionHandlerTest {
  private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

  @Test
  void appExceptionMapsErrorCodeStatusAndCustomDetail() {
    AppException defaultEx = AppException.unauthorized();
    assertThat(defaultEx.getErrorCode()).isEqualTo(ErrorCode.UNAUTHORIZED);
    assertThat(defaultEx.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED);
    assertThat(defaultEx.getCode()).isEqualTo("UNAUTHORIZED");
    assertThat(defaultEx.getMessage()).isEqualTo(ErrorCode.UNAUTHORIZED.getMessage());

    AppException customEx = new AppException(ErrorCode.FORBIDDEN, "Admin role required");
    ResponseEntity<ApiResponse<Void>> response = handler.handleAppException(customEx);
    assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    assertThat(response.getBody()).isNotNull();
    assertThat(response.getBody().success()).isFalse();
    assertThat(response.getBody().code()).isEqualTo("FORBIDDEN");
    assertThat(response.getBody().message()).isEqualTo("Admin role required");
  }

  @Test
  void appExceptionRejectsNullErrorCodeAndFallsBackWhenDetailIsBlank() {
    assertThatThrownBy(() -> new AppException(null)).isInstanceOf(NullPointerException.class);
    AppException blankDetail = new AppException(ErrorCode.USER_NOT_FOUND, "   ");
    assertThat(blankDetail.getMessage()).isEqualTo(ErrorCode.USER_NOT_FOUND.getMessage());
  }

  @Test
  void handlerMapsDuplicateKeySecurityAndUnexpectedErrorsToApiResponse() {
    ResponseEntity<ApiResponse<Void>> duplicate = handler.handleDuplicateKey();
    assertThat(duplicate.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    assertThat(duplicate.getBody().code()).isEqualTo(ErrorCode.ACCOUNT_EXISTS.getCode());

    ResponseEntity<ApiResponse<Void>> denied = handler.handleAccessDenied();
    assertThat(denied.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    assertThat(denied.getBody().code()).isEqualTo(ErrorCode.FORBIDDEN.getCode());

    ResponseEntity<ApiResponse<Void>> unexpected =
        handler.handleUnexpected(new RuntimeException("boom"));
    assertThat(unexpected.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
    assertThat(unexpected.getBody().code()).isEqualTo(ErrorCode.INTERNAL_ERROR.getCode());
    assertThat(unexpected.getBody().message()).doesNotContain("boom");
  }
}
