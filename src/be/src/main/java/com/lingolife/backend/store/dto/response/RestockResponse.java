package com.lingolife.backend.store.dto.response;

public record RestockResponse(
    Long movementId, Long inventoryId, long quantityAdded, String requestKey) {}
