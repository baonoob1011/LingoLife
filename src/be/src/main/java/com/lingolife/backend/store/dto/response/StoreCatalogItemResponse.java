package com.lingolife.backend.store.dto.response;

import com.lingolife.backend.common.enums.DataVerificationStatus;
import java.math.BigDecimal;
import java.util.List;

public record StoreCatalogItemResponse(
    Long catalogItemId,
    String productCode,
    String name,
    String description,
    String categoryCode,
    String categoryName,
    BigDecimal basePrice,
    DataVerificationStatus priceStatus,
    DataVerificationStatus productStatus,
    boolean available,
    boolean stockTracked,
    List<StoreCatalogVariantResponse> variants,
    List<StoreCatalogModifierGroupResponse> modifierGroups,
    List<StoreCatalogIngredientResponse> ingredients) {}
