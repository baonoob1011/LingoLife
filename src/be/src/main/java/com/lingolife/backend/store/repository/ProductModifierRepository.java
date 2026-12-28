package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.ProductModifier;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductModifierRepository extends JpaRepository<ProductModifier, Long> {
  @Query(
      "select m from ProductModifier m join fetch m.group g join fetch g.catalogItem where m.id in :ids and m.available = true")
  List<ProductModifier> findAvailableIds(@Param("ids") List<Long> ids);

  @Query(
      "select m from ProductModifier m join fetch m.group g where m.id in :ids and g.catalogItem.id = :itemId and m.available = true")
  List<ProductModifier> findAllowed(@Param("ids") List<Long> ids, @Param("itemId") Long itemId);

  List<ProductModifier> findByGroupIdInAndAvailableTrueOrderByDisplayOrderAsc(List<Long> groupIds);
}
