package com.lingolife.backend.store.dto.response;

import java.util.List;

public record StoreCatalogModifierGroupResponse(
    String code,
    String name,
    int minSelections,
    int maxSelections,
    List<StoreCatalogModifierResponse> options) {}
