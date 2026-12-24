package com.lingolife.backend.conversation.dto.response;

import java.util.List;

public record LlmTurnResponse(
    String reply,
    String translatedContent,
    List<String> suggestedResponses,
    GrammarCorrectionResponse grammarFeedback,
    ActionInvocationResponse action,
    List<String> completedObjectiveCodes,
    List<String> matchedVocabulary,
    String provider) {}
