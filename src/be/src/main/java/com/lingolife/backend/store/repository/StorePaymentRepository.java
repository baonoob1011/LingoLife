package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.StorePayment;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StorePaymentRepository extends JpaRepository<StorePayment, Long> {
  Optional<StorePayment> findByOrderId(Long orderId);

  Optional<StorePayment> findByRequestKey(String requestKey);
}
