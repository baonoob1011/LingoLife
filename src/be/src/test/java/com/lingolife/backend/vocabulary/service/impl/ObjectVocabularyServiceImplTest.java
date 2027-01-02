package com.lingolife.backend.vocabulary.service.impl;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.interior.entity.ObjectDefinition;
import com.lingolife.backend.interior.repository.ObjectDefinitionRepository;
import com.lingolife.backend.interior.repository.ObjectDefinitionTranslationRepository;
import com.lingolife.backend.vocabulary.dto.response.ObjectVocabularyResponse;
import com.lingolife.backend.vocabulary.helper.LanguageTags;
import com.lingolife.backend.vocabulary.mapper.VocabularyMapper;
import com.lingolife.backend.vocabulary.repository.ObjectVocabularyRepository;
import com.lingolife.backend.vocabulary.repository.VocabularyAudioAssetRepository;
import com.lingolife.backend.vocabulary.repository.VocabularyExampleRepository;
import com.lingolife.backend.vocabulary.repository.VocabularyExampleTranslationRepository;
import com.lingolife.backend.vocabulary.repository.VocabularyPronunciationRepository;
import com.lingolife.backend.vocabulary.repository.VocabularyTranslationRepository;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.entity.World;
import com.lingolife.backend.world.enums.SceneType;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.repository.BuildingRepository;
import com.lingolife.backend.world.repository.SceneRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class ObjectVocabularyServiceImplTest {
  private final ObjectDefinitionRepository objectDefinitions =
      mock(ObjectDefinitionRepository.class);
  private final SceneRepository scenes = mock(SceneRepository.class);
  private final BuildingRepository buildings = mock(BuildingRepository.class);
  private final ObjectVocabularyRepository objectVocabularies =
      mock(ObjectVocabularyRepository.class);
  private final VocabularyTranslationRepository translations =
      mock(VocabularyTranslationRepository.class);
  private final VocabularyPronunciationRepository pronunciations =
      mock(VocabularyPronunciationRepository.class);
  private final VocabularyExampleRepository examples = mock(VocabularyExampleRepository.class);
  private final VocabularyExampleTranslationRepository exampleTranslations =
      mock(VocabularyExampleTranslationRepository.class);
  private final VocabularyAudioAssetRepository audioAssets =
      mock(VocabularyAudioAssetRepository.class);
  private final VocabularyMapper mapper = mock(VocabularyMapper.class);

  private final ObjectVocabularyServiceImpl service =
      new ObjectVocabularyServiceImpl(
          objectDefinitions,
          scenes,
          buildings,
          objectVocabularies,
          translations,
          pronunciations,
          examples,
          exampleTranslations,
          audioAssets,
          mapper,
          new LanguageTags(),
          mock(ObjectDefinitionTranslationRepository.class));

  @Test
  void returnsVocabularyForAnActiveInteriorSceneAndObjectDefinition() {
    Long sceneId = 9L;
    Scene scene = activeInteriorScene();
    ObjectDefinition definition = mock(ObjectDefinition.class);
    ObjectVocabularyResponse expected =
        new ObjectVocabularyResponse(sceneId, 7L, "CAFE_ESPRESSO", "Espresso machine", List.of());
    when(scenes.findByIdWithWorld(sceneId)).thenReturn(Optional.of(scene));
    when(objectDefinitions.findByCode("CAFE_ESPRESSO")).thenReturn(Optional.of(definition));
    when(definition.getStatus()).thenReturn("ACTIVE");
    when(objectVocabularies.findByObjectDefinition_CodeAndSense_ActiveTrueOrderByDisplayOrderAsc(
            "CAFE_ESPRESSO"))
        .thenReturn(List.of());
    when(mapper.object(sceneId, definition, List.of())).thenReturn(expected);

    assertSame(expected, service.findBySceneIdAndObjectCode(sceneId, "CAFE_ESPRESSO"));
    verify(translations, never()).findBySense_IdIn(org.mockito.ArgumentMatchers.anyList());
  }

  @Test
  void supportsActiveOutdoorScenesForCityWideVocabulary() {
    Long sceneId = 9L;
    Scene scene = activeInteriorScene();
    when(scene.getSceneType()).thenReturn(SceneType.OUTDOOR);
    ObjectDefinition definition = mock(ObjectDefinition.class);
    ObjectVocabularyResponse expected =
        new ObjectVocabularyResponse(sceneId, 11L, "CITY_CATHEDRAL", "Cathedral", List.of());

    when(scenes.findByIdWithWorld(sceneId)).thenReturn(Optional.of(scene));
    when(objectDefinitions.findByCode("CITY_CATHEDRAL")).thenReturn(Optional.of(definition));
    when(definition.getStatus()).thenReturn("ACTIVE");
    when(objectVocabularies.findByObjectDefinition_CodeAndSense_ActiveTrueOrderByDisplayOrderAsc(
            "CITY_CATHEDRAL"))
        .thenReturn(List.of());
    when(mapper.object(sceneId, definition, List.of())).thenReturn(expected);

    assertSame(expected, service.findBySceneIdAndObjectCode(sceneId, "CITY_CATHEDRAL"));
  }

  @Test
  void rejectsInactiveScenesBeforeReadingVocabulary() {
    Scene scene = mock(Scene.class);
    when(scene.getStatus()).thenReturn(WorldStatus.INACTIVE);
    when(scenes.findByIdWithWorld(9L)).thenReturn(Optional.of(scene));

    assertThrows(AppException.class, () -> service.findBySceneIdAndObjectCode(9L, "CAFE_ESPRESSO"));
    verify(objectDefinitions, never()).findByCode("CAFE_ESPRESSO");
  }

  private Scene activeInteriorScene() {
    Scene scene = mock(Scene.class);
    World world = mock(World.class);
    when(scene.getSceneType()).thenReturn(SceneType.INTERIOR_GLB);
    when(scene.getStatus()).thenReturn(WorldStatus.ACTIVE);
    when(scene.getBuildingId()).thenReturn(null);
    when(scene.getWorld()).thenReturn(world);
    when(world.getStatus()).thenReturn(WorldStatus.ACTIVE);
    return scene;
  }
}
