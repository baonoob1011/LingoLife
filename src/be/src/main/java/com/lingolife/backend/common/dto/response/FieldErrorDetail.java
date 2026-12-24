package com.lingolife.backend.common.dto.response;

/** Single field validation error returned inside {@link ApiResponse#errors()}. */
public record FieldErrorDetail(String field, String message) {}
