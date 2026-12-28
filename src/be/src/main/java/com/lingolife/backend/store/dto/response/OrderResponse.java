package com.lingolife.backend.store.dto.response;

import com.lingolife.backend.store.enums.StoreOrderStatus;
import java.math.BigDecimal;
import java.util.List;

public record OrderResponse(
    Long id,
    Long storeId,
    String currency,
    BigDecimal total,
    StoreOrderStatus status,
    List<OrderItemResponse> items) {}
