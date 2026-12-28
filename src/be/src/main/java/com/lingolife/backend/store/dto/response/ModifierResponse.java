package com.lingolife.backend.store.dto.response;

import java.math.BigDecimal;

public record ModifierResponse(Long id, String code, String name, BigDecimal priceDelta) {}
