package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.Store;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StoreRepository extends JpaRepository<Store, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select s from Store s where s.id = :id and s.active = true")
  Optional<Store> lockActive(@Param("id") Long id);

  Optional<Store> findByCodeAndActiveTrue(String code);

  Optional<Store> findByBuildingIdAndActiveTrue(Long buildingId);
}
