package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.ShopCatalog;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ShopCatalogRepository extends JpaRepository<ShopCatalog, Long> {
  List<ShopCatalog> findByStoreIdAndActiveTrueOrderByCodeAsc(Long storeId);
}
