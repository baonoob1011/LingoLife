package com.lingolife.backend.character.helper;

import com.lingolife.backend.character.entity.CharacterAppearance;
import com.lingolife.backend.character.entity.CharacterEquipment;
import com.lingolife.backend.character.entity.CosmeticItem;
import java.util.Objects;
import org.springframework.stereotype.Component;

@Component
public class CharacterEquipmentHelper {

  public CharacterEquipment equip(CharacterAppearance appearance, CosmeticItem item) {
    Objects.requireNonNull(appearance, "appearance");
    requireActiveItem(item);
    return CharacterEquipment.builder()
        .appearance(appearance)
        .cosmeticItem(item)
        .slot(item.getSlot())
        .build();
  }

  public void replaceItem(CharacterEquipment equipment, CosmeticItem item) {
    Objects.requireNonNull(equipment, "equipment");
    requireActiveItem(item);
    if (equipment.getSlot() != item.getSlot()) {
      throw new IllegalArgumentException("Cosmetic item does not match the equipment slot");
    }
    equipment.setCosmeticItem(item);
  }

  public void validateSlot(CharacterEquipment equipment) {
    if (equipment == null
        || equipment.getAppearance() == null
        || equipment.getCosmeticItem() == null
        || equipment.getSlot() == null
        || equipment.getSlot() != equipment.getCosmeticItem().getSlot()) {
      throw new IllegalStateException("Equipment must match its cosmetic item slot");
    }
  }

  private void requireActiveItem(CosmeticItem item) {
    if (item == null || item.getSlot() == null || !item.isActive()) {
      throw new IllegalArgumentException("An active cosmetic item with a slot is required");
    }
  }
}
