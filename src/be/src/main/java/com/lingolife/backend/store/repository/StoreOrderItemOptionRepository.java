package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.StoreOrderItemOption;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoreOrderItemOptionRepository extends JpaRepository<StoreOrderItemOption, Long> {
  List<StoreOrderItemOption> findByOrderItemIdIn(List<Long> itemIds);
}
