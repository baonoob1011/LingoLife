package com.lingolife.backend.vocabulary.dto.response;

import com.lingolife.backend.vocabulary.enums.CefrLevel;
import com.lingolife.backend.vocabulary.enums.PartOfSpeech;
import com.lingolife.backend.vocabulary.enums.VocabularyTermType;
import java.util.List;

public record VocabularySenseResponse(
    Long id,
    String term,
    String languageCode,
    VocabularyTermType termType,
    PartOfSpeech partOfSpeech,
    String definitionEn,
    String contextNote,
    CefrLevel cefrLevel,
    Integer difficultyScore,
    boolean primary,
    List<VocabularyTranslationResponse> translations,
    List<VocabularyPronunciationResponse> pronunciations,
    List<VocabularyExampleResponse> examples) {}
