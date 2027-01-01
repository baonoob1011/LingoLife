package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.IngredientTranslation;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IngredientTranslationRepository
    extends JpaRepository<IngredientTranslation, Long> {
  List<IngredientTranslation> findByIngredientIdInAndLocaleIn(
      Collection<Long> ingredientIds, Collection<String> locales);
}
