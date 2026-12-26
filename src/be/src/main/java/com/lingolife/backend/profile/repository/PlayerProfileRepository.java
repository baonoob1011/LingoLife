package com.lingolife.backend.profile.repository;

import com.lingolife.backend.profile.entity.PlayerProfile;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerProfileRepository extends JpaRepository<PlayerProfile, Long> {
  Optional<PlayerProfile> findByUserId(Long userId);

  boolean existsByUserId(Long userId);
}
