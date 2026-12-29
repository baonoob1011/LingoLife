package com.lingolife.backend.vocabulary.repository;

import com.lingolife.backend.vocabulary.entity.VocabularyPronunciation;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VocabularyPronunciationRepository
    extends JpaRepository<VocabularyPronunciation, Long> {
  @EntityGraph(attributePaths = "term")
  List<VocabularyPronunciation> findByTerm_IdIn(Collection<Long> termIds);
}
