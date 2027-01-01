package com.lingolife.backend.store.mapper;

import com.lingolife.backend.npc.domain.NpcCatalogContext;
import com.lingolife.backend.store.dto.response.StoreCatalogIngredientResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogItemResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogModifierGroupResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogModifierResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogVariantResponse;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.Named;

@Mapper(componentModel = "spring")
public interface StoreNpcCatalogContextMapper {

  NpcCatalogContext toContext(StoreCatalogResponse source);

  @Mapping(target = "price", source = "unitPrice")
  @Mapping(target = "status", source = "verificationStatus")
  NpcCatalogContext.Variant toVariant(StoreCatalogVariantResponse source);

  @Mapping(target = "status", source = "verificationStatus")
  NpcCatalogContext.Modifier toModifier(StoreCatalogModifierResponse source);

  @Mapping(target = "modifiers", source = "modifierGroups", qualifiedByName = "flattenModifiers")
  NpcCatalogContext.Item toItem(StoreCatalogItemResponse source);

  NpcCatalogContext.Ingredient toIngredient(StoreCatalogIngredientResponse source);

  @Named("flattenModifiers")
  default List<NpcCatalogContext.Modifier> flattenModifiers(
      List<StoreCatalogModifierGroupResponse> groups) {
    return groups.stream()
        .flatMap(group -> group.options().stream())
        .map(this::toModifier)
        .toList();
  }
}
