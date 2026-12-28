package com.lingolife.backend.store.dto.response;

import java.math.BigDecimal;

public record VariantResponse(Long id, String sku, String name, BigDecimal unitPrice) {}
