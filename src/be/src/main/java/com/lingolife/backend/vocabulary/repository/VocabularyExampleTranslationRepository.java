package com.lingolife.backend.vocabulary.repository;

import com.lingolife.backend.vocabulary.entity.VocabularyExampleTranslation;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VocabularyExampleTranslationRepository
    extends JpaRepository<VocabularyExampleTranslation, Long> {
  @EntityGraph(attributePaths = "example")
  List<VocabularyExampleTranslation> findByExample_IdIn(Collection<Long> exampleIds);
}
