package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.StoreService;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoreServiceRepository extends JpaRepository<StoreService, Long> {
  Optional<StoreService> findByIdAndStoreIdAndActiveTrue(Long id, Long storeId);
}
