package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.ShopCatalogItem;
import com.lingolife.backend.store.enums.ProductStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ShopCatalogItemRepository extends JpaRepository<ShopCatalogItem, Long> {
  boolean existsByCatalogIdAndProductStatus(Long catalogId, ProductStatus status);

  @Query(
      "select i from ShopCatalogItem i join fetch i.product join fetch i.catalog c where i.id in :ids and c.store.id = :storeId and c.active = true and i.available = true")
  List<ShopCatalogItem> findAvailableItems(
      @Param("ids") List<Long> ids, @Param("storeId") Long storeId);

  @Query(
      "select i from ShopCatalogItem i join fetch i.product join fetch i.catalog c where i.id = :id and c.store.id = :storeId and c.active = true and i.available = true")
  Optional<ShopCatalogItem> findAvailableInStore(
      @Param("id") Long id, @Param("storeId") Long storeId);

  @Query(
      "select i from ShopCatalogItem i join fetch i.product p where i.catalog.id = :catalogId and i.available = true and p.status = :status order by i.displayOrder, i.id")
  Page<ShopCatalogItem> findPage(
      @Param("catalogId") Long catalogId, @Param("status") ProductStatus status, Pageable pageable);

  @Query(
      "select i from ShopCatalogItem i join fetch i.product p where i.catalog.id = :catalogId and p.status = :status order by i.displayOrder, i.id")
  Page<ShopCatalogItem> findCatalogPage(
      @Param("catalogId") Long catalogId, @Param("status") ProductStatus status, Pageable pageable);
}
