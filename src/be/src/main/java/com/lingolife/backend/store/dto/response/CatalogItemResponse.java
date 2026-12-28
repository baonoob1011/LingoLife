package com.lingolife.backend.store.dto.response;

import java.math.BigDecimal;

public record CatalogItemResponse(
    Long id, Long productId, String productName, BigDecimal unitPrice, boolean stockTracked) {}
