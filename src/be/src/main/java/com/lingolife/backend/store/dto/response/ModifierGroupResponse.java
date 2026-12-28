package com.lingolife.backend.store.dto.response;

public record ModifierGroupResponse(
    Long id, String code, String name, int minSelections, int maxSelections) {}
