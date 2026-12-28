package com.lingolife.backend.store.dto.response;

import java.math.BigDecimal;

public record OrderOptionResponse(String optionName, BigDecimal priceDelta) {}
