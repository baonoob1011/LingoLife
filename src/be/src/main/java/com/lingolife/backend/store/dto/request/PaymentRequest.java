package com.lingolife.backend.store.dto.request;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PaymentRequest(
    @NotBlank @Size(max = 100) String requestKey, @AssertTrue boolean confirmed) {}
