package com.lingolife.backend.store.mapper;

import com.lingolife.backend.store.dto.response.BookingResponse;
import com.lingolife.backend.store.dto.response.CatalogItemResponse;
import com.lingolife.backend.store.dto.response.CatalogResponse;
import com.lingolife.backend.store.dto.response.ModifierGroupResponse;
import com.lingolife.backend.store.dto.response.ModifierResponse;
import com.lingolife.backend.store.dto.response.OrderItemResponse;
import com.lingolife.backend.store.dto.response.OrderOptionResponse;
import com.lingolife.backend.store.dto.response.OrderResponse;
import com.lingolife.backend.store.dto.response.PaymentResponse;
import com.lingolife.backend.store.dto.response.RestockResponse;
import com.lingolife.backend.store.dto.response.VariantResponse;
import com.lingolife.backend.store.dto.response.WorkResponse;
import com.lingolife.backend.store.entity.CatalogItemVariant;
import com.lingolife.backend.store.entity.InventoryMovement;
import com.lingolife.backend.store.entity.NpcWorkExecution;
import com.lingolife.backend.store.entity.ProductModifier;
import com.lingolife.backend.store.entity.ProductModifierGroup;
import com.lingolife.backend.store.entity.ServiceBooking;
import com.lingolife.backend.store.entity.ShopCatalog;
import com.lingolife.backend.store.entity.ShopCatalogItem;
import com.lingolife.backend.store.entity.StoreOrder;
import com.lingolife.backend.store.entity.StoreOrderItem;
import com.lingolife.backend.store.entity.StoreOrderItemOption;
import com.lingolife.backend.store.entity.StorePayment;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface StoreMapper {
  @Mapping(target = "movementId", source = "id")
  @Mapping(target = "inventoryId", source = "inventory.id")
  @Mapping(target = "quantityAdded", source = "delta")
  RestockResponse restock(InventoryMovement source);

  CatalogResponse catalog(ShopCatalog source);

  @Mapping(target = "productId", source = "product.id")
  @Mapping(target = "productName", source = "product.name")
  CatalogItemResponse item(ShopCatalogItem source);

  @Mapping(target = "id", source = "id")
  @Mapping(target = "sku", source = "variant.sku")
  @Mapping(target = "name", source = "variant.name")
  VariantResponse variant(CatalogItemVariant source);

  ModifierGroupResponse group(ProductModifierGroup source);

  ModifierResponse modifier(ProductModifier source);

  @Mapping(target = "storeId", source = "store.id")
  OrderResponse order(StoreOrder source);

  OrderItemResponse orderItem(StoreOrderItem source);

  OrderOptionResponse option(StoreOrderItemOption source);

  @Mapping(target = "orderId", source = "order.id")
  PaymentResponse payment(StorePayment source);

  @Mapping(target = "resourceId", source = "resource.id")
  BookingResponse booking(ServiceBooking source);

  @Mapping(target = "orderId", source = "order.id")
  @Mapping(target = "assignmentId", source = "assignment.id")
  @Mapping(target = "routineId", source = "routine.id")
  WorkResponse work(NpcWorkExecution source);
}
