package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.ProductModifierGroup;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductModifierGroupRepository extends JpaRepository<ProductModifierGroup, Long> {
  List<ProductModifierGroup> findByCatalogItemIdInOrderByDisplayOrderAsc(List<Long> itemIds);

  List<ProductModifierGroup> findByCatalogItemIdOrderByDisplayOrderAsc(Long itemId);
}
