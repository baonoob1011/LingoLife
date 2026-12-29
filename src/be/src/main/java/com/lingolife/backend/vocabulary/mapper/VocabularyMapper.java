package com.lingolife.backend.vocabulary.mapper;

import com.lingolife.backend.interior.entity.ObjectDefinition;
import com.lingolife.backend.vocabulary.dto.response.ObjectVocabularyResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularyAudioAssetResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularyExampleResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularyExampleTranslationResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularyPronunciationResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularySenseResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularyTranslationResponse;
import com.lingolife.backend.vocabulary.entity.ObjectVocabulary;
import com.lingolife.backend.vocabulary.entity.VocabularyAudioAsset;
import com.lingolife.backend.vocabulary.entity.VocabularyExample;
import com.lingolife.backend.vocabulary.entity.VocabularyExampleTranslation;
import com.lingolife.backend.vocabulary.entity.VocabularyPronunciation;
import com.lingolife.backend.vocabulary.entity.VocabularyTranslation;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface VocabularyMapper {
  @Mapping(target = "objectName", source = "definition.name")
  @Mapping(target = "objectDefinitionId", source = "definition.id")
  @Mapping(target = "objectCode", source = "definition.code")
  ObjectVocabularyResponse object(
      Long sceneId, ObjectDefinition definition, List<VocabularySenseResponse> senses);

  @Mapping(target = "id", source = "link.sense.id")
  @Mapping(target = "term", source = "link.sense.term.term")
  @Mapping(target = "languageCode", source = "link.sense.term.languageCode")
  @Mapping(target = "termType", source = "link.sense.term.termType")
  @Mapping(target = "partOfSpeech", source = "link.sense.term.partOfSpeech")
  @Mapping(target = "definitionEn", source = "link.sense.definitionEn")
  @Mapping(target = "contextNote", source = "link.sense.contextNote")
  @Mapping(target = "cefrLevel", source = "link.sense.cefrLevel")
  @Mapping(target = "difficultyScore", source = "link.sense.difficultyScore")
  @Mapping(target = "primary", source = "link.primary")
  @Mapping(target = "translations", source = "translations")
  @Mapping(target = "pronunciations", source = "pronunciations")
  @Mapping(target = "examples", source = "examples")
  VocabularySenseResponse sense(
      ObjectVocabulary link,
      List<VocabularyTranslationResponse> translations,
      List<VocabularyPronunciationResponse> pronunciations,
      List<VocabularyExampleResponse> examples);

  VocabularyTranslationResponse translation(VocabularyTranslation translation);

  @Mapping(target = "audioAssets", source = "audioAssets")
  VocabularyPronunciationResponse pronunciation(
      VocabularyPronunciation pronunciation, List<VocabularyAudioAssetResponse> audioAssets);

  VocabularyExampleTranslationResponse exampleTranslation(VocabularyExampleTranslation translation);

  @Mapping(target = "translations", source = "translations")
  @Mapping(target = "audioAssets", source = "audioAssets")
  VocabularyExampleResponse example(
      VocabularyExample example,
      List<VocabularyExampleTranslationResponse> translations,
      List<VocabularyAudioAssetResponse> audioAssets);

  VocabularyAudioAssetResponse audio(VocabularyAudioAsset audio);
}
