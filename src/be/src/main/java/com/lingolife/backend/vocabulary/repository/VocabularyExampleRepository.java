package com.lingolife.backend.vocabulary.repository;

import com.lingolife.backend.vocabulary.entity.VocabularyExample;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VocabularyExampleRepository extends JpaRepository<VocabularyExample, Long> {
  @EntityGraph(attributePaths = "sense")
  List<VocabularyExample> findBySense_IdInAndActiveTrue(Collection<Long> senseIds);
}
