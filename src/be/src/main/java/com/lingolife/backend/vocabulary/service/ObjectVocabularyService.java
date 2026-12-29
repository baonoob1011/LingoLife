package com.lingolife.backend.vocabulary.service;

import com.lingolife.backend.vocabulary.dto.response.ObjectVocabularyResponse;

public interface ObjectVocabularyService {
  ObjectVocabularyResponse findBySceneIdAndObjectCode(Long sceneId, String objectCode);

  ObjectVocabularyResponse findBySceneIdAndObjectCode(
      Long sceneId, String objectCode, String learningLanguage, String nativeLanguage);
}
