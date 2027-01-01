package com.lingolife.backend.store.dto.response;

import com.lingolife.backend.store.enums.StorePaymentMethod;
import com.lingolife.backend.store.enums.StorePaymentStatus;
import java.math.BigDecimal;
import java.time.Instant;

public record PaymentResponse(
    Long id,
    Long orderId,
    BigDecimal amount,
    String currency,
    StorePaymentMethod paymentMethod,
    StorePaymentStatus status,
    Instant paidAt,
    Instant refundedAt) {}
