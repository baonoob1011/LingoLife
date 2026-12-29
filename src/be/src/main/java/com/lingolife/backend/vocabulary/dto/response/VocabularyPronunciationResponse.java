package com.lingolife.backend.vocabulary.dto.response;

import java.util.List;

public record VocabularyPronunciationResponse(
    String localeCode,
    String ipa,
    String phoneticText,
    boolean defaultPronunciation,
    List<VocabularyAudioAssetResponse> audioAssets) {}
