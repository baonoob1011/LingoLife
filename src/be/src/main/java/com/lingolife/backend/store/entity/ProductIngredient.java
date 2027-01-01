package com.lingolife.backend.store.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.common.enums.DataVerificationStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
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
    name = "product_ingredients",
    uniqueConstraints = @UniqueConstraint(columnNames = {"product_id", "ingredient_id"}))
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ProductIngredient extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "product_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_product_ingredients_product_id"))
  private Product product;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(
      name = "ingredient_id",
      nullable = false,
      foreignKey = @ForeignKey(name = "fk_product_ingredients_ingredient_id"))
  private Ingredient ingredient;

  @Enumerated(EnumType.STRING)
  @Column(name = "verification_status", nullable = false, length = 24)
  private DataVerificationStatus verificationStatus;

  @Column(name = "allergen_disclosure_status", nullable = false, length = 24)
  private String allergenDisclosureStatus;

  @Column(name = "source_note", length = 300)
  private String sourceNote;
}
