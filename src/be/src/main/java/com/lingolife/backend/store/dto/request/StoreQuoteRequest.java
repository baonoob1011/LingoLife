package com.lingolife.backend.store.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record StoreQuoteRequest(
    @NotEmpty @Size(max = 50) List<@Valid StoreOrderLineRequest> items) {}
