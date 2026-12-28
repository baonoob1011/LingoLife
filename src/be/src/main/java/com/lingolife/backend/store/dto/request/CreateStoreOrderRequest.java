package com.lingolife.backend.store.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CreateStoreOrderRequest(
    @NotBlank @Size(max = 100) String requestKey,
    @AssertTrue boolean confirmed,
    @NotEmpty @Size(max = 50) List<@Valid StoreOrderLineRequest> items) {}
