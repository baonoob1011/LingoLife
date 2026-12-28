package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.CatalogItemVariant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CatalogItemVariantRepository extends JpaRepository<CatalogItemVariant, Long> {
  @Query(
      "select v from CatalogItemVariant v join fetch v.variant p where v.id in :ids and v.available = true and p.active = true")
  List<CatalogItemVariant> findAvailableIds(@Param("ids") List<Long> ids);

  @Query(
      "select v from CatalogItemVariant v join fetch v.variant where v.id = :id and v.catalogItem.id = :itemId and v.available = true and v.variant.active = true and v.variant.product.id = :productId")
  Optional<CatalogItemVariant> findAvailable(
      @Param("id") Long id, @Param("itemId") Long itemId, @Param("productId") Long productId);

  @Query(
      "select v from CatalogItemVariant v join fetch v.variant p join fetch p.product join fetch v.catalogItem where v.catalogItem.id = :itemId and v.available = true and p.active = true")
  List<CatalogItemVariant> findByCatalogItemIdAndAvailableTrue(@Param("itemId") Long itemId);

  @Query(
      "select v from CatalogItemVariant v join fetch v.variant p join fetch p.product join fetch v.catalogItem where v.catalogItem.id in :itemIds and v.available = true and p.active = true")
  List<CatalogItemVariant> findByCatalogItemIdInAndAvailableTrue(
      @Param("itemIds") List<Long> itemIds);
}
