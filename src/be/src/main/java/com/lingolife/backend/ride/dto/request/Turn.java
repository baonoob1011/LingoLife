package com.lingolife.backend.ride.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record Turn(
    @Min(0) long revision,
    @NotBlank @Pattern(regexp = "HAIL|BOARD|SAY|ARRIVE|EXIT|CANCEL") String event,
    @NotNull @Size(max = 300) String text,
    @NotNull @Pattern(regexp = "[ABC][12]") String level,
    @Min(0) @Max(5000) double meters,
    @NotNull @Size(max = 48) String next) {}
