package com.lingolife.backend.speech.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record TranscribeRequest(
    @NotBlank @Pattern(regexp = "[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*") @Size(max = 35) String locale,
    @NotBlank @Size(max = 1400000) String audio,
    @Size(max = 600) String hints) {}
