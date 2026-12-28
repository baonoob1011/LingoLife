package com.lingolife.backend.store.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
    name = "store_order_item_options",
    uniqueConstraints = {@UniqueConstraint(columnNames = {"order_item_id", "modifier_id"})})
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class StoreOrderItemOption extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "order_item_id", nullable = false)
  private StoreOrderItem orderItem;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "modifier_id", nullable = false)
  private ProductModifier modifier;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "catalog_item_id", nullable = false)
  private ShopCatalogItem catalogItem;

  @Column(name = "option_name", nullable = false, length = 120)
  private String optionName;

  @Column(name = "price_delta", nullable = false, precision = 12, scale = 2)
  private BigDecimal priceDelta;
}
