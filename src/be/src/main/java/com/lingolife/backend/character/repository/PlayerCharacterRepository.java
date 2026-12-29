package com.lingolife.backend.character.repository;

import com.lingolife.backend.character.entity.PlayerCharacter;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerCharacterRepository extends JpaRepository<PlayerCharacter, Long> {

  Optional<PlayerCharacter> findByUserId(Long userId);
}
