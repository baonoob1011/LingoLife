package com.lingolife.backend.store.dto.response;

import java.util.List;

public record CatalogItemDetails(
    CatalogItemResponse item, List<VariantResponse> variants, List<ModifierGroupDetails> groups) {}
