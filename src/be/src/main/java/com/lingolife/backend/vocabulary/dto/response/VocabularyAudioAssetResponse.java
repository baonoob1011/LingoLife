package com.lingolife.backend.vocabulary.dto.response;

import com.lingolife.backend.vocabulary.enums.VocabularyAudioSourceType;
import java.math.BigDecimal;

public record VocabularyAudioAssetResponse(
    String storageKey,
    String mimeType,
    Long durationMs,
    VocabularyAudioSourceType sourceType,
    BigDecimal speechRate,
    String voiceKey) {}
