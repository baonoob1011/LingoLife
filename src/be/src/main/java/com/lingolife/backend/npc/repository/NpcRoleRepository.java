package com.lingolife.backend.npc.repository;

import com.lingolife.backend.npc.entity.NpcRole;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcRoleRepository extends JpaRepository<NpcRole, Long> {

  Optional<NpcRole> findByRoleCode(String roleCode);
}
