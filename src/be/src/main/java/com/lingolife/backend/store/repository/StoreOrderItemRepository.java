package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.StoreOrderItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoreOrderItemRepository extends JpaRepository<StoreOrderItem, Long> {
  List<StoreOrderItem> findByOrderIdOrderByIdAsc(Long orderId);
}
