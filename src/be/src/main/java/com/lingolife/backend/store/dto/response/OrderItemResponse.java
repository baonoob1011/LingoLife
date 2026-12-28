package com.lingolife.backend.store.dto.response;

import java.math.BigDecimal;
import java.util.List;

public record OrderItemResponse(
    Long id,
    String productName,
    String sku,
    int quantity,
    BigDecimal unitPrice,
    BigDecimal lineTotal,
    List<OrderOptionResponse> options) {}
