package com.lingolife.backend.conversation.dto.response;

import com.lingolife.backend.conversation.enums.MemoryType;

public record MemoryItemResponse(
    Long id, MemoryType memoryType, String memoryContent, short importance) {}
