package com.lingolife.backend.vocabulary.dto.response;

public record VocabularyTranslationResponse(
    String languageCode, String translatedText, boolean preferred, String note) {}
