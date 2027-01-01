package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.ProductTranslation;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductTranslationRepository extends JpaRepository<ProductTranslation, Long> {
  List<ProductTranslation> findByProductIdInAndLocaleIn(
      Collection<Long> productIds, Collection<String> locales);
}
