package com.lingolife.backend.interior.repository;

import com.lingolife.backend.interior.entity.ObjectDefinitionTranslation;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ObjectDefinitionTranslationRepository
    extends JpaRepository<ObjectDefinitionTranslation, Long> {
  @EntityGraph(attributePaths = "objectDefinition")
  List<ObjectDefinitionTranslation> findByObjectDefinition_IdInAndLanguageTagIn(
      Collection<Long> objectIds, Collection<String> languageTags);
}
