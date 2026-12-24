package com.lingolife.backend.dialogue.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Bilingual coach explanation with natural example and vocabulary hint")
public record CoachAnswerResponse(
    Long conversationId,
    String answerVi,
    String naturalExampleEn,
    String pronunciationTip,
    String suggestedVocabWord,
    String suggestedVocabMeaningVi,
    String provider) {}
