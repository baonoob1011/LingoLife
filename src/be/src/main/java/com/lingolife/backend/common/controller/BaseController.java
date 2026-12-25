package com.lingolife.backend.common.controller;

import com.lingolife.backend.common.dto.response.ApiResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;

/** Common response helpers for REST controllers. */
public abstract class BaseController {

  protected final <T> ResponseEntity<ApiResponse<T>> ok(T data) {
    return ApiResponse.ok(data).toResponseEntity();
  }

  protected final <T> ResponseEntity<ApiResponse<T>> ok(T data, HttpHeaders headers) {
    return ResponseEntity.ok().headers(headers).body(ApiResponse.ok(data));
  }

  protected final <T> ResponseEntity<ApiResponse<T>> created(T data) {
    return ApiResponse.created(data).toResponseEntity();
  }

  protected final ResponseEntity<ApiResponse<Void>> message(String value) {
    return ApiResponse.message(value).toResponseEntity();
  }

  protected final ResponseEntity<ApiResponse<Void>> message(String value, HttpHeaders headers) {
    return ResponseEntity.ok().headers(headers).body(ApiResponse.message(value));
  }
}
