package com.lingolife.backend.store.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

public record StoreOrderLineRequest(
    @NotNull @Positive Long catalogItemId,
    @Positive Long itemVariantId,
    @NotNull @Size(max = 30) List<@NotNull @Positive Long> modifierIds,
    @Min(1) @Max(100) int quantity) {}
