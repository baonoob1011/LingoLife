package com.lingolife.backend.store.dto.response;

import java.util.List;

public record ModifierGroupDetails(ModifierGroupResponse group, List<ModifierResponse> modifiers) {}
