package com.lingolife.backend.conversation.repository;

import com.lingolife.backend.conversation.entity.NpcAction;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcActionRepository extends JpaRepository<NpcAction, Long> {
  List<NpcAction> findByRoleIdAndActiveTrueOrderByIdAsc(Long roleId);
}
