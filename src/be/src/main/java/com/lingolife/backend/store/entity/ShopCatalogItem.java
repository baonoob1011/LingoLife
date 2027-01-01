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
    name = "shop_catalog_items",
    uniqueConstraints = {
      @UniqueConstraint(columnNames = {"catalog_id", "product_id"}),
      @UniqueConstraint(columnNames = {"id", "product_id"}),
      @UniqueConstraint(columnNames = {"id", "store_id"})
    })
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ShopCatalogItem extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "catalog_id", nullable = false)
  private ShopCatalog catalog;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "store_id", nullable = false)
  private Store store;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "product_id", nullable = false)
  private Product product;

  @Column(name = "unit_price", nullable = false, precision = 12, scale = 2)
  private BigDecimal unitPrice;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(name = "price_verification_status", length = 24)
  private DataVerificationStatus priceVerificationStatus = DataVerificationStatus.SIMULATED;

  @Builder.Default
  @Column(name = "is_available", nullable = false)
  private boolean available = true;

  @Builder.Default
  @Column(name = "display_order", nullable = false)
  private int displayOrder = 0;

  @Builder.Default
  @Column(name = "stock_tracked", nullable = false)
  private boolean stockTracked = false;
}
