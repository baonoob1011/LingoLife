package com.lingolife.backend.store.dto.response;

import com.lingolife.backend.common.enums.DataVerificationStatus;
import java.math.BigDecimal;

public record StoreCatalogModifierResponse(
    Long id,
    String code,
    String name,
    BigDecimal priceDelta,
    boolean available,
    DataVerificationStatus verificationStatus) {}
