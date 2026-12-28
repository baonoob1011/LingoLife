package com.lingolife.backend.store.dto.response;

public record AvailabilityResponse(
    Long catalogItemId, Long itemVariantId, boolean available, Long quantity) {}
