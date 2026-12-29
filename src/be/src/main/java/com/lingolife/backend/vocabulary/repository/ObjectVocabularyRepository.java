package com.lingolife.backend.vocabulary.repository;

import com.lingolife.backend.vocabulary.entity.ObjectVocabulary;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ObjectVocabularyRepository extends JpaRepository<ObjectVocabulary, Long> {
  @EntityGraph(attributePaths = {"objectDefinition", "sense", "sense.term"})
  List<ObjectVocabulary> findByObjectDefinition_CodeAndSense_ActiveTrueOrderByDisplayOrderAsc(
      String objectCode);
}
