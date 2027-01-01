package com.lingolife.backend.store.dto.request;

import com.lingolife.backend.store.enums.StorePaymentMethod;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PaymentRequest(
    @NotBlank @Size(max = 100) String requestKey,
    @AssertTrue boolean confirmed,
    StorePaymentMethod paymentMethod) {
  public PaymentRequest(String requestKey, boolean confirmed) {
    this(requestKey, confirmed, StorePaymentMethod.GAME_WALLET);
  }
}
