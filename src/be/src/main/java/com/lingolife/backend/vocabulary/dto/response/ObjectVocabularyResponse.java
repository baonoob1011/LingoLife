package com.lingolife.backend.vocabulary.dto.response;

import java.util.List;

public record ObjectVocabularyResponse(
    Long sceneId,
    Long objectDefinitionId,
    String objectCode,
    String objectName,
    List<VocabularySenseResponse> senses) {}
