package com.lingolife.backend.npc.domain;

import com.lingolife.backend.common.enums.DataVerificationStatus;
import java.math.BigDecimal;
import java.util.List;

public record NpcCatalogContext(String currency, List<Item> items) {

  public NpcCatalogContext {
    items = List.copyOf(items);
  }

  public record Item(
      String productCode,
      String name,
      BigDecimal basePrice,
      DataVerificationStatus priceStatus,
      boolean available,
      List<Variant> variants,
      List<Modifier> modifiers,
      List<Ingredient> ingredients) {

    public Item {
      variants = variants == null ? List.of() : List.copyOf(variants);
      modifiers = modifiers == null ? List.of() : List.copyOf(modifiers);
      ingredients = ingredients == null ? List.of() : List.copyOf(ingredients);
    }
  }

  public record Variant(String name, BigDecimal price, DataVerificationStatus status) {}

  public record Modifier(String name, BigDecimal priceDelta, DataVerificationStatus status) {}

  public record Ingredient(
      String name, DataVerificationStatus verificationStatus, String allergenDisclosureStatus) {}
}
