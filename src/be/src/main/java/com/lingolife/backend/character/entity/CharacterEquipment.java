package com.lingolife.backend.character.entity;

import com.lingolife.backend.character.enums.CosmeticSlot;
import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "character_equipment",
    uniqueConstraints =
        @UniqueConstraint(
            name = "uk_character_equipment_appearance_slot",
            columnNames = {"appearance_id", "slot"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class CharacterEquipment extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "appearance_id", nullable = false, updatable = false)
  @Setter(AccessLevel.NONE)
  private CharacterAppearance appearance;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "cosmetic_item_id", nullable = false)
  private CosmeticItem cosmeticItem;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20, updatable = false)
  @Setter(AccessLevel.NONE)
  private CosmeticSlot slot;
}
