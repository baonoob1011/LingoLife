package com.lingolife.backend.character.repository;

import com.lingolife.backend.character.entity.CharacterAppearance;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CharacterAppearanceRepository extends JpaRepository<CharacterAppearance, Long> {

  Optional<CharacterAppearance> findByPlayerCharacterId(Long playerCharacterId);
}
