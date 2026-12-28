package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.StoreOrder;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StoreOrderRepository extends JpaRepository<StoreOrder, Long> {
  Optional<StoreOrder> findByStoreIdAndPlayerIdAndRequestKey(
      Long storeId, Long playerId, String requestKey);

  Optional<StoreOrder> findByPlayerIdAndRequestKey(Long playerId, String requestKey);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select o from StoreOrder o where o.id = :id and o.player.id = :playerId")
  Optional<StoreOrder> lockOwned(@Param("id") Long id, @Param("playerId") Long playerId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select o from StoreOrder o where o.id = :id")
  Optional<StoreOrder> lockOrder(@Param("id") Long id);

  Optional<StoreOrder> findByIdAndPlayerId(Long id, Long playerId);
}
