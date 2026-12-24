package com.lingolife.backend.common.openapi;

import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import org.springdoc.core.customizers.OperationCustomizer;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;

@Component
public class ApiResultCustomizer implements OperationCustomizer {
  @Override
  public Operation customize(Operation operation, HandlerMethod handlerMethod) {
    ApiResult result = handlerMethod.getMethodAnnotation(ApiResult.class);
    if (result == null) {
      return operation;
    }
    if (operation.getResponses() == null) {
      operation.setResponses(new ApiResponses());
    }
    describe(
        operation,
        result.success(),
        HttpStatus.valueOf(Integer.parseInt(result.success())).getReasonPhrase());
    describe(operation, "400", result.badRequest());
    describe(operation, "404", result.notFound());
    describe(operation, "409", result.conflict());
    describe(operation, "429", result.tooManyRequests());
    return operation;
  }

  private void describe(Operation operation, String code, String description) {
    if (description.isBlank()) {
      return;
    }
    ApiResponse response = operation.getResponses().get(code);
    if (response == null) {
      response = new ApiResponse();
      operation.getResponses().addApiResponse(code, response);
    }
    response.setDescription(description);
  }
}
