package com.lingolife.backend.character.repository;

import com.lingolife.backend.character.entity.CosmeticItem;
import com.lingolife.backend.character.enums.CosmeticSlot;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CosmeticItemRepository extends JpaRepository<CosmeticItem, Long> {

  Optional<CosmeticItem> findByCode(String code);

  Optional<CosmeticItem> findByCodeAndActiveTrue(String code);

  List<CosmeticItem> findAllByActiveTrueOrderBySlotAscIdAsc();

  List<CosmeticItem> findAllBySlotAndActiveTrueOrderByIdAsc(CosmeticSlot slot);
}
