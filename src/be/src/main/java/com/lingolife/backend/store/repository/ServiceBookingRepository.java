package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.ServiceBooking;
import com.lingolife.backend.store.enums.BookingStatus;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ServiceBookingRepository extends JpaRepository<ServiceBooking, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select b from ServiceBooking b where b.id = :id and b.player.id = :playerId")
  Optional<ServiceBooking> lockOwned(@Param("id") Long id, @Param("playerId") Long playerId);

  boolean existsByResourceIdAndStatusAndStartAtLessThanAndEndAtGreaterThan(
      Long resourceId, BookingStatus status, Instant endAt, Instant startAt);

  Optional<ServiceBooking> findByPlayerIdAndRequestKey(Long playerId, String requestKey);
}
