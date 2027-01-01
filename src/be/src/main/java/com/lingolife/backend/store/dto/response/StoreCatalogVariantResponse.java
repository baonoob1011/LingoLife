package com.lingolife.backend.store.dto.response;

import com.lingolife.backend.common.enums.DataVerificationStatus;
import java.math.BigDecimal;

public record StoreCatalogVariantResponse(
    Long id,
    String sku,
    String name,
    Integer volumeMl,
    BigDecimal unitPrice,
    DataVerificationStatus verificationStatus) {}
