package com.lingolife.backend.conversation.dto.response;

public record GrammarCorrectionResponse(
    boolean hasError, String originalText, String correctedText, String explanation) {}
