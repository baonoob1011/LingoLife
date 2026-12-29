package com.lingolife.backend.vocabulary.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.interior.entity.ObjectDefinition;
import com.lingolife.backend.interior.entity.ObjectDefinitionTranslation;
import com.lingolife.backend.interior.repository.ObjectDefinitionRepository;
import com.lingolife.backend.interior.repository.ObjectDefinitionTranslationRepository;
import com.lingolife.backend.vocabulary.dto.response.ObjectVocabularyResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularyAudioAssetResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularyExampleResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularyExampleTranslationResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularyPronunciationResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularySenseResponse;
import com.lingolife.backend.vocabulary.dto.response.VocabularyTranslationResponse;
import com.lingolife.backend.vocabulary.entity.ObjectVocabulary;
import com.lingolife.backend.vocabulary.entity.VocabularyExample;
import com.lingolife.backend.vocabulary.entity.VocabularyPronunciation;
import com.lingolife.backend.vocabulary.helper.LanguageTags;
import com.lingolife.backend.vocabulary.mapper.VocabularyMapper;
import com.lingolife.backend.vocabulary.repository.ObjectVocabularyRepository;
import com.lingolife.backend.vocabulary.repository.VocabularyAudioAssetRepository;
import com.lingolife.backend.vocabulary.repository.VocabularyExampleRepository;
import com.lingolife.backend.vocabulary.repository.VocabularyExampleTranslationRepository;
import com.lingolife.backend.vocabulary.repository.VocabularyPronunciationRepository;
import com.lingolife.backend.vocabulary.repository.VocabularyTranslationRepository;
import com.lingolife.backend.vocabulary.service.ObjectVocabularyService;
import com.lingolife.backend.world.enums.SceneType;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.repository.BuildingRepository;
import com.lingolife.backend.world.repository.SceneRepository;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ObjectVocabularyServiceImpl implements ObjectVocabularyService {
  private static final String ACTIVE = "ACTIVE";

  private final ObjectDefinitionRepository objectDefinitions;
  private final SceneRepository scenes;
  private final BuildingRepository buildings;
  private final ObjectVocabularyRepository objectVocabularies;
  private final VocabularyTranslationRepository translations;
  private final VocabularyPronunciationRepository pronunciations;
  private final VocabularyExampleRepository examples;
  private final VocabularyExampleTranslationRepository exampleTranslations;
  private final VocabularyAudioAssetRepository audioAssets;
  private final VocabularyMapper mapper;
  private final LanguageTags languageTags;
  private final ObjectDefinitionTranslationRepository objectTranslations;

  @Override
  @Transactional(readOnly = true)
  public ObjectVocabularyResponse findBySceneIdAndObjectCode(Long sceneId, String objectCode) {
    return findBySceneIdAndObjectCode(sceneId, objectCode, "en-US", "vi");
  }

  @Override
  @Transactional(readOnly = true)
  public ObjectVocabularyResponse findBySceneIdAndObjectCode(
      Long sceneId, String objectCode, String learningLanguage, String nativeLanguage) {
    List<String> learningTags = languageTags.fallback(learningLanguage, "en-US");
    List<String> nativeTags = languageTags.fallback(nativeLanguage, "en-US");
    var scene =
        scenes
            .findByIdWithWorld(sceneId)
            .filter(
                item ->
                    item.getSceneType() != SceneType.OUTDOOR
                        && item.getStatus() == WorldStatus.ACTIVE
                        && item.getWorld().getStatus() == WorldStatus.ACTIVE)
            .orElseThrow(() -> new AppException(ErrorCode.SCENE_NOT_FOUND));
    if (scene.getBuildingId() != null
        && !buildings.existsByIdAndWorldId(scene.getBuildingId(), scene.getWorld().getId())) {
      throw new AppException(ErrorCode.INVALID_REQUEST);
    }
    ObjectDefinition definition =
        objectDefinitions
            .findByCode(objectCode)
            .filter(item -> ACTIVE.equals(item.getStatus()))
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
    List<ObjectVocabulary> links =
        objectVocabularies.findByObjectDefinition_CodeAndSense_ActiveTrueOrderByDisplayOrderAsc(
            objectCode);
    if (links.isEmpty()) {
      return mapper.object(sceneId, definition, List.of());
    }

    List<Long> senseIds = links.stream().map(link -> link.getSense().getId()).distinct().toList();
    List<Long> termIds =
        links.stream().map(link -> link.getSense().getTerm().getId()).distinct().toList();
    List<VocabularyPronunciation> pronunciationRows = pronunciations.findByTerm_IdIn(termIds);
    List<VocabularyExample> exampleRows = examples.findBySense_IdInAndActiveTrue(senseIds);
    List<Long> exampleIds = exampleRows.stream().map(example -> example.getId()).toList();
    List<Long> pronunciationIds =
        pronunciationRows.stream().map(pronunciation -> pronunciation.getId()).toList();

    Map<Long, List<VocabularyTranslationResponse>> translationsBySense =
        group(
            translations.findBySense_IdIn(senseIds),
            translation -> translation.getSense().getId(),
            mapper::translation);
    Map<Long, List<VocabularyExampleTranslationResponse>> translationsByExample =
        group(
            exampleTranslations.findByExample_IdIn(exampleIds),
            translation -> translation.getExample().getId(),
            mapper::exampleTranslation);
    Map<Long, List<VocabularyAudioAssetResponse>> audioByPronunciation =
        group(
            audioAssets.findByPronunciation_IdInAndActiveTrue(pronunciationIds),
            audio -> audio.getPronunciation().getId(),
            mapper::audio);
    Map<Long, List<VocabularyAudioAssetResponse>> audioByExample =
        group(
            audioAssets.findByExample_IdInAndActiveTrue(exampleIds),
            audio -> audio.getExample().getId(),
            mapper::audio);
    Map<Long, List<VocabularyPronunciationResponse>> pronunciationsByTerm =
        pronunciationRows.stream()
            .collect(
                Collectors.groupingBy(
                    pronunciation -> pronunciation.getTerm().getId(),
                    Collectors.mapping(
                        pronunciation ->
                            mapper.pronunciation(
                                pronunciation,
                                audioByPronunciation.getOrDefault(
                                    pronunciation.getId(), List.of())),
                        Collectors.toList())));
    Map<Long, List<VocabularyExampleResponse>> examplesBySense =
        exampleRows.stream()
            .collect(
                Collectors.groupingBy(
                    example -> example.getSense().getId(),
                    Collectors.mapping(
                        example ->
                            mapper.example(
                                example,
                                translationsByExample.getOrDefault(example.getId(), List.of()),
                                audioByExample.getOrDefault(example.getId(), List.of())),
                        Collectors.toList())));

    List<VocabularySenseResponse> senses =
        links.stream()
            .map(
                link ->
                    mapper.sense(
                        link,
                        translationsBySense.getOrDefault(link.getSense().getId(), List.of()),
                        pronunciationsByTerm.getOrDefault(
                            link.getSense().getTerm().getId(), List.of()),
                        examplesBySense.getOrDefault(link.getSense().getId(), List.of())))
            .toList();
    senses =
        senses.stream()
            .filter(sense -> learningTags.contains(sense.languageCode()))
            .map(
                sense ->
                    new VocabularySenseResponse(
                        sense.id(),
                        sense.term(),
                        sense.languageCode(),
                        sense.termType(),
                        sense.partOfSpeech(),
                        sense.definitionEn(),
                        sense.contextNote(),
                        sense.cefrLevel(),
                        sense.difficultyScore(),
                        sense.primary(),
                        sense.translations().stream()
                            .filter(t -> nativeTags.contains(t.languageCode()))
                            .toList(),
                        sense.pronunciations(),
                        sense.examples()))
            .toList();
    ObjectVocabularyResponse base = mapper.object(sceneId, definition, senses);
    List<ObjectDefinitionTranslation> localized =
        objectTranslations.findByObjectDefinition_IdInAndLanguageTagIn(
            List.of(definition.getId()), nativeTags);
    String name =
        nativeTags.stream()
            .flatMap(
                tag -> localized.stream().filter(row -> row.getLanguageTag().equalsIgnoreCase(tag)))
            .map(ObjectDefinitionTranslation::getDisplayName)
            .findFirst()
            .orElse(base.objectName());
    return new ObjectVocabularyResponse(
        base.sceneId(), base.objectDefinitionId(), base.objectCode(), name, base.senses());
  }

  private <T, R> Map<Long, List<R>> group(
      Collection<T> values, Function<T, Long> key, Function<T, R> mapping) {
    return values.stream()
        .map(value -> Map.entry(key.apply(value), mapping.apply(value)))
        .collect(
            Collectors.groupingBy(
                Map.Entry::getKey, Collectors.mapping(Map.Entry::getValue, Collectors.toList())));
  }
}
