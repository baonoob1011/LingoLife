package com.lingolife.backend.store.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.common.enums.DataVerificationStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "product_modifiers",
    uniqueConstraints = {
      @UniqueConstraint(columnNames = {"group_id", "code"}),
      @UniqueConstraint(columnNames = {"id", "catalog_item_id"})
    })
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ProductModifier extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "group_id", nullable = false)
  private ProductModifierGroup group;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "catalog_item_id", nullable = false)
  private ShopCatalogItem catalogItem;

  @Column(name = "code", nullable = false, length = 80)
  private String code;

  @Column(name = "name", nullable = false, length = 120)
  private String name;

  @Column(name = "price_delta", nullable = false, precision = 12, scale = 2)
  private BigDecimal priceDelta;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "verification_status", length = 24)
  private DataVerificationStatus verificationStatus = DataVerificationStatus.SIMULATED;

  @Builder.Default
  @Column(name = "is_available", nullable = false)
  private boolean available = true;

  @Builder.Default
  @Column(name = "display_order", nullable = false)
  private int displayOrder = 0;
}
