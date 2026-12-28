package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.ServiceResource;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ServiceResourceRepository extends JpaRepository<ServiceResource, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select r from ServiceResource r join fetch r.storeService s where r.id = :id and r.active = true and s.active = true and s.store.id = :storeId")
  Optional<ServiceResource> lockResource(@Param("id") Long id, @Param("storeId") Long storeId);
}
