package com.lingolife.backend.store.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public record BookingRequest(
    @NotBlank @Size(max = 100) String requestKey,
    @NotNull @Positive Long resourceId,
    @NotNull Instant startAt,
    @NotNull Instant endAt) {}
