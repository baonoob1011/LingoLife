package com.lingolife.backend.store.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.store.dto.request.PaymentRequest;
import com.lingolife.backend.store.dto.response.OrderResponse;
import com.lingolife.backend.store.dto.response.PaymentResponse;
import com.lingolife.backend.store.service.StoreBusinessService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/store-orders/{orderId}")
@PreAuthorize("hasAuthority('" + PermissionCodes.STORE_ORDER + "')")
@RequiredArgsConstructor
public class StoreOrderController extends BaseController {
  private final StoreBusinessService service;

  @GetMapping
  public ResponseEntity<ApiResponse<OrderResponse>> get(@PathVariable Long orderId) {
    return ok(service.getOrder(orderId));
  }

  @PostMapping("/pay")
  public ResponseEntity<ApiResponse<PaymentResponse>> pay(
      @PathVariable Long orderId, @Valid @RequestBody PaymentRequest request) {
    return ok(service.pay(orderId, request));
  }

  @PostMapping("/cancel")
  public ResponseEntity<ApiResponse<OrderResponse>> cancel(@PathVariable Long orderId) {
    return ok(service.cancel(orderId));
  }

  @PostMapping("/collect")
  public ResponseEntity<ApiResponse<OrderResponse>> collect(@PathVariable Long orderId) {
    return ok(service.collect(orderId));
  }
}
