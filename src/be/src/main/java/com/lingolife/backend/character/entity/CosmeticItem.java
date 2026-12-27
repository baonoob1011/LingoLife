package com.lingolife.backend.character.entity;

import com.lingolife.backend.character.enums.CosmeticSlot;
import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(
    name = "cosmetic_items",
    uniqueConstraints = @UniqueConstraint(name = "uk_cosmetic_items_code", columnNames = "code"))
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class CosmeticItem extends BaseEntity {

  @Column(nullable = false, length = 80)
  private String code;

  @Column(nullable = false, length = 100)
  private String name;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private CosmeticSlot slot;

  @Column(name = "asset_key", nullable = false, length = 200)
  private String assetKey;

  @Builder.Default
  @Column(nullable = false)
  private boolean active = true;
}
