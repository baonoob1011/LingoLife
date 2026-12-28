package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.StoreInventory;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StoreInventoryRepository extends JpaRepository<StoreInventory, Long> {
  @Query(
      "select i from StoreInventory i where i.catalogItem.id = :itemId and ((:variantId is null and i.itemVariant is null) or i.itemVariant.id = :variantId)")
  Optional<StoreInventory> findStock(
      @Param("itemId") Long itemId, @Param("variantId") Long variantId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select i from StoreInventory i where i.id = :id")
  Optional<StoreInventory> lockById(@Param("id") Long id);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select i from StoreInventory i where i.catalogItem.id = :itemId and ((:variantId is null and i.itemVariant is null) or i.itemVariant.id = :variantId)")
  Optional<StoreInventory> lockStock(
      @Param("itemId") Long itemId, @Param("variantId") Long variantId);
}
