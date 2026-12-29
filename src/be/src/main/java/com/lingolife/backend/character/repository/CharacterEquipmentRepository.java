package com.lingolife.backend.character.repository;

import com.lingolife.backend.character.entity.CharacterEquipment;
import com.lingolife.backend.character.enums.CosmeticSlot;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CharacterEquipmentRepository extends JpaRepository<CharacterEquipment, Long> {

  @EntityGraph(attributePaths = "cosmeticItem")
  List<CharacterEquipment> findAllByAppearanceIdOrderBySlotAsc(Long appearanceId);

  Optional<CharacterEquipment> findByAppearanceIdAndSlot(Long appearanceId, CosmeticSlot slot);
}
