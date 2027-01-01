package com.lingolife.backend.store.mapper;

import com.lingolife.backend.npc.dto.response.NpcDialogueScriptResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogIngredientResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogItemResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogModifierGroupResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogModifierResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogVariantResponse;
import com.lingolife.backend.store.entity.CatalogItemVariant;
import com.lingolife.backend.store.entity.IngredientTranslation;
import com.lingolife.backend.store.entity.ProductIngredient;
import com.lingolife.backend.store.entity.ProductModifier;
import com.lingolife.backend.store.entity.ProductModifierGroup;
import com.lingolife.backend.store.entity.ProductTranslation;
import com.lingolife.backend.store.entity.ShopCatalogItem;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface StoreCatalogMapper {
  StoreCatalogResponse catalog(
      Long storeId,
      String storeCode,
      String storeName,
      String catalogCode,
      String locale,
      String currency,
      List<StoreCatalogItemResponse> items,
      List<NpcDialogueScriptResponse> dialogueScripts);

  @Mapping(target = "catalogItemId", source = "source.id")
  @Mapping(target = "productCode", source = "source.product.code")
  @Mapping(
      target = "name",
      expression =
          "java(translation == null ? source.getProduct().getName() : translation.getName())")
  @Mapping(
      target = "description",
      expression =
          "java(translation == null || translation.getDescription() == null ? source.getProduct().getDescription() : translation.getDescription())")
  @Mapping(
      target = "categoryCode",
      expression =
          "java(source.getProduct().getCategory() == null ? null : source.getProduct().getCategory().getCode())")
  @Mapping(
      target = "categoryName",
      expression =
          "java(source.getProduct().getCategory() == null ? null : source.getProduct().getCategory().getName())")
  @Mapping(target = "basePrice", source = "source.unitPrice")
  @Mapping(
      target = "priceStatus",
      expression =
          "java(source.getPriceVerificationStatus() == null ? DataVerificationStatus.UNKNOWN : source.getPriceVerificationStatus())")
  @Mapping(
      target = "productStatus",
      expression =
          "java(source.getProduct().getVerificationStatus() == null ? DataVerificationStatus.UNKNOWN : source.getProduct().getVerificationStatus())")
  @Mapping(target = "available", source = "source.available")
  @Mapping(target = "stockTracked", source = "source.stockTracked")
  @Mapping(target = "variants", source = "variants")
  @Mapping(target = "modifierGroups", source = "modifierGroups")
  @Mapping(target = "ingredients", source = "ingredients")
  StoreCatalogItemResponse item(
      ShopCatalogItem source,
      ProductTranslation translation,
      List<StoreCatalogVariantResponse> variants,
      List<StoreCatalogModifierGroupResponse> modifierGroups,
      List<StoreCatalogIngredientResponse> ingredients);

  @Mapping(target = "id", source = "id")
  @Mapping(target = "sku", source = "variant.sku")
  @Mapping(target = "name", source = "variant.name")
  @Mapping(target = "volumeMl", source = "variant.volumeMl")
  @Mapping(target = "unitPrice", source = "unitPrice")
  @Mapping(
      target = "verificationStatus",
      expression =
          "java(source.getVariant().getVerificationStatus() == null ? DataVerificationStatus.UNKNOWN : source.getVariant().getVerificationStatus())")
  StoreCatalogVariantResponse variant(CatalogItemVariant source);

  @Mapping(target = "id", source = "source.id")
  @Mapping(target = "code", source = "source.code")
  @Mapping(target = "name", source = "source.name")
  @Mapping(target = "priceDelta", source = "source.priceDelta")
  @Mapping(target = "available", source = "source.available")
  @Mapping(
      target = "verificationStatus",
      expression =
          "java(source.getVerificationStatus() == null ? DataVerificationStatus.UNKNOWN : source.getVerificationStatus())")
  StoreCatalogModifierResponse modifier(ProductModifier source);

  @Mapping(target = "code", source = "source.code")
  @Mapping(target = "name", source = "source.name")
  @Mapping(target = "minSelections", source = "source.minSelections")
  @Mapping(target = "maxSelections", source = "source.maxSelections")
  @Mapping(target = "options", source = "options")
  StoreCatalogModifierGroupResponse modifierGroup(
      ProductModifierGroup source, List<StoreCatalogModifierResponse> options);

  @Mapping(target = "code", source = "source.ingredient.code")
  @Mapping(
      target = "name",
      expression =
          "java(translation == null ? source.getIngredient().getName() : translation.getName())")
  @Mapping(
      target = "verificationStatus",
      expression =
          "java(source.getVerificationStatus() == null ? DataVerificationStatus.UNKNOWN : source.getVerificationStatus())")
  @Mapping(target = "allergenDisclosureStatus", source = "source.allergenDisclosureStatus")
  StoreCatalogIngredientResponse ingredient(
      ProductIngredient source, IngredientTranslation translation);
}
