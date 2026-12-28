package com.lingolife.backend.store.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record AssignWorkRequest(
    @NotNull @Positive Long assignmentId, @NotNull @Positive Long routineId) {}
