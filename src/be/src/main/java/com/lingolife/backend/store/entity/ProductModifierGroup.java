package com.lingolife.backend.store.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
    name = "product_modifier_groups",
    uniqueConstraints = {
      @UniqueConstraint(columnNames = {"catalog_item_id", "code"}),
      @UniqueConstraint(columnNames = {"id", "catalog_item_id"})
    })
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ProductModifierGroup extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "catalog_item_id", nullable = false)
  private ShopCatalogItem catalogItem;

  @Column(name = "code", nullable = false, length = 80)
  private String code;

  @Column(name = "name", nullable = false, length = 120)
  private String name;

  @Builder.Default
  @Column(name = "min_selections", nullable = false)
  private int minSelections = 0;

  @Builder.Default
  @Column(name = "max_selections", nullable = false)
  private int maxSelections = 1;

  @Builder.Default
  @Column(name = "display_order", nullable = false)
  private int displayOrder = 0;
}
