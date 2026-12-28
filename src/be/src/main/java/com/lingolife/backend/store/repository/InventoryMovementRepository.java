package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.InventoryMovement;
import com.lingolife.backend.store.enums.InventoryMovementKind;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InventoryMovementRepository extends JpaRepository<InventoryMovement, Long> {
  Optional<InventoryMovement> findByRequestKey(String requestKey);

  List<InventoryMovement> findByOrderIdAndKind(Long orderId, InventoryMovementKind kind);
}
