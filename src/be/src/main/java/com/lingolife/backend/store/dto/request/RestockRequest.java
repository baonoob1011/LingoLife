package com.lingolife.backend.store.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record RestockRequest(
    @NotBlank @Size(max = 100) String requestKey, @Positive long quantity) {}
