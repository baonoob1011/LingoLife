package com.lingolife.backend.vocabulary.repository;

import com.lingolife.backend.vocabulary.entity.VocabularyTranslation;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VocabularyTranslationRepository
    extends JpaRepository<VocabularyTranslation, Long> {
  @EntityGraph(attributePaths = "sense")
  List<VocabularyTranslation> findBySense_IdIn(Collection<Long> senseIds);
}
