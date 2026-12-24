package com.lingolife.backend.conversation.dto.response;

import java.util.Map;

public record ActionInvocationResponse(String actionCode, Map<String, Object> parameters) {}
