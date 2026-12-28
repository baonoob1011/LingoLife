package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.NpcWorkExecution;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcWorkExecutionRepository extends JpaRepository<NpcWorkExecution, Long> {
  Optional<NpcWorkExecution> findByOrderId(Long orderId);
}
