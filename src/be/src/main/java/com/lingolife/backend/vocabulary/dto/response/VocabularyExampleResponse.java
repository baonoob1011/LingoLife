package com.lingolife.backend.vocabulary.dto.response;

import com.lingolife.backend.vocabulary.enums.CefrLevel;
import java.util.List;

public record VocabularyExampleResponse(
    String sentence,
    String languageCode,
    String context,
    CefrLevel cefrLevel,
    List<VocabularyExampleTranslationResponse> translations,
    List<VocabularyAudioAssetResponse> audioAssets) {}
