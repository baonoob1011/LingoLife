package com.lingolife.backend.vocabulary.repository;

import com.lingolife.backend.vocabulary.entity.VocabularyAudioAsset;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VocabularyAudioAssetRepository extends JpaRepository<VocabularyAudioAsset, Long> {
  @EntityGraph(attributePaths = "pronunciation")
  List<VocabularyAudioAsset> findByPronunciation_IdInAndActiveTrue(Collection<Long> ids);

  @EntityGraph(attributePaths = "example")
  List<VocabularyAudioAsset> findByExample_IdInAndActiveTrue(Collection<Long> ids);
}
