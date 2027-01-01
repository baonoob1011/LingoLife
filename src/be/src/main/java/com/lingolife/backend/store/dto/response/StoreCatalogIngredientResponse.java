package com.lingolife.backend.store.dto.response;

import com.lingolife.backend.common.enums.DataVerificationStatus;

public record StoreCatalogIngredientResponse(
    String code,
    String name,
    DataVerificationStatus verificationStatus,
    String allergenDisclosureStatus) {}
