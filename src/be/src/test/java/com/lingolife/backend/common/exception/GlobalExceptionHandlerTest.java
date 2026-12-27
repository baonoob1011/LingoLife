package com.lingolife.backend.common.exception;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.common.enums.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CodeDeliveryFailureException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.InvalidParameterException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.NotAuthorizedException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotConfirmedException;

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

  @Test
  void handlerMapsCognitoExceptionsToStandardApiResponse() {
    ResponseEntity<ApiResponse<Void>> unauthorized = handler.handleCognitoUnauthorized();
    assertThat(unauthorized.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    assertThat(unauthorized.getBody().code()).isEqualTo(ErrorCode.UNAUTHORIZED.getCode());

    ResponseEntity<ApiResponse<Void>> badRequest =
        handler.handleCognitoBadRequest(
            InvalidParameterException.builder().message("invalid param").build());
    assertThat(badRequest.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    assertThat(badRequest.getBody().code())
        .isEqualTo(ErrorCode.IDENTITY_REQUEST_REJECTED.getCode());

    ResponseEntity<ApiResponse<Void>> rateLimited = handler.handleCognitoRateLimited();
    assertThat(rateLimited.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
    assertThat(rateLimited.getBody().code()).isEqualTo(ErrorCode.RATE_LIMIT_EXCEEDED.getCode());

    ResponseEntity<ApiResponse<Void>> deliveryFailed =
        handler.handleCognitoCodeDeliveryFailure(
            CodeDeliveryFailureException.builder().message("ses error").build());
    assertThat(deliveryFailed.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    assertThat(deliveryFailed.getBody().code())
        .isEqualTo(ErrorCode.EMAIL_VERIFICATION_SEND_FAILED.getCode());

    ResponseEntity<ApiResponse<Void>> unconfirmed =
        handler.handleCognitoAccountState(
            UserNotConfirmedException.builder().message("User is not confirmed.").build());
    assertThat(unconfirmed.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    assertThat(unconfirmed.getBody().code()).isEqualTo(ErrorCode.FORBIDDEN.getCode());
    assertThat(unconfirmed.getBody().message()).isEqualTo("User is not confirmed.");

    ResponseEntity<ApiResponse<Void>> unavailable =
        handler.handleCognitoUnavailable(
            CognitoIdentityProviderException.builder().message("upstream error").build());
    assertThat(unavailable.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    assertThat(unavailable.getBody().code())
        .isEqualTo(ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE.getCode());

    ResponseEntity<ApiResponse<Void>> sdkUnavailable =
        handler.handleCognitoUnavailable(SdkClientException.create("Unable to execute HTTP"));
    assertThat(sdkUnavailable.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    assertThat(sdkUnavailable.getBody().code())
        .isEqualTo(ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE.getCode());

    ResponseEntity<ApiResponse<Void>> illegalArg =
        handler.handleIllegalArgument(
            new IllegalArgumentException("Volume must be between 0 and 100"));
    assertThat(illegalArg.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    assertThat(illegalArg.getBody().code()).isEqualTo(ErrorCode.INVALID_REQUEST.getCode());
    assertThat(illegalArg.getBody().message()).isEqualTo("Volume must be between 0 and 100");
    assertThat(NotAuthorizedException.builder().message("denied").build()).isNotNull();
  }
}
