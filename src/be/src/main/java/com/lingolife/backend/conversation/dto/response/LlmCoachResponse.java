package com.lingolife.backend.conversation.dto.response;

public record LlmCoachResponse(
    String answerVi,
    String naturalExampleEn,
    String pronunciationTip,
    String suggestedVocabWord,
    String suggestedVocabMeaningVi,
    String provider) {}
