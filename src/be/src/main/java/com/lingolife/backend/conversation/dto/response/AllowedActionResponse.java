package com.lingolife.backend.conversation.dto.response;

import com.fasterxml.jackson.databind.JsonNode;

public record AllowedActionResponse(
    Long id,
    String actionCode,
    String actionName,
    String description,
    JsonNode parametersSchema,
    boolean requiresConfirmation) {}
