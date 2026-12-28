package com.lingolife.backend.store.dto.response;

import java.math.BigDecimal;

public record OrderQuoteResponse(String currency, BigDecimal total) {}
