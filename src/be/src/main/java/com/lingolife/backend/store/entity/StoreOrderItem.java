package com.lingolife.backend.store.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "store_order_items",
    uniqueConstraints = @UniqueConstraint(columnNames = {"id", "catalog_item_id"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class StoreOrderItem extends BaseEntity {
  @Builder.Default
  @OneToMany(mappedBy = "orderItem")
  private List<StoreOrderItemOption> options = new ArrayList<>();

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "order_id", nullable = false)
  private StoreOrder order;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "store_id", nullable = false)
  private Store store;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "catalog_item_id", nullable = false)
  private ShopCatalogItem catalogItem;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "item_variant_id")
  private CatalogItemVariant itemVariant;

  @Column(name = "product_name", nullable = false, length = 150)
  private String productName;

  @Column(name = "sku", length = 100)
  private String sku;

  @Column(name = "quantity", nullable = false)
  private int quantity;

  @Column(name = "stock_tracked", nullable = false)
  private boolean stockTracked;

  @Column(name = "unit_price", nullable = false, precision = 12, scale = 2)
  private BigDecimal unitPrice;

  @Column(name = "line_total", nullable = false, precision = 12, scale = 2)
  private BigDecimal lineTotal;
}
