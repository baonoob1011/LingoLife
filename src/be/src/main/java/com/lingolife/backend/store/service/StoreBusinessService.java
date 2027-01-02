package com.lingolife.backend.store.service;

import com.lingolife.backend.store.dto.request.AssignWorkRequest;
import com.lingolife.backend.store.dto.request.BookingRequest;
import com.lingolife.backend.store.dto.request.CreateStoreOrderRequest;
import com.lingolife.backend.store.dto.request.PaymentRequest;
import com.lingolife.backend.store.dto.request.RestockRequest;
import com.lingolife.backend.store.dto.request.StoreOrderLineRequest;
import com.lingolife.backend.store.dto.response.AvailabilityResponse;
import com.lingolife.backend.store.dto.response.BookingResponse;
import com.lingolife.backend.store.dto.response.CatalogItemDetails;
import com.lingolife.backend.store.dto.response.CatalogItemResponse;
import com.lingolife.backend.store.dto.response.CatalogResponse;
import com.lingolife.backend.store.dto.response.OrderQuoteResponse;
import com.lingolife.backend.store.dto.response.OrderResponse;
import com.lingolife.backend.store.dto.response.PaymentResponse;
import com.lingolife.backend.store.dto.response.RestockResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogResponse;
import com.lingolife.backend.store.dto.response.StorePageResponse;
import com.lingolife.backend.store.dto.response.WorkResponse;
import com.lingolife.backend.store.enums.NpcWorkStatus;
import java.util.List;
import java.util.Optional;

public interface StoreBusinessService {
  StoreCatalogResponse catalogByCode(String storeCode, String catalogCode, String locale);

  boolean hasAccessibleStore(Long buildingId);

  boolean hasActiveCatalogItems(Long buildingId);

  Optional<StoreCatalogResponse> catalogByBuildingId(Long buildingId, String locale);

  List<CatalogResponse> catalogs(Long storeId);

  StorePageResponse<CatalogItemResponse> catalogItems(
      Long storeId, Long catalogId, int page, int size);

  CatalogItemDetails itemDetails(Long storeId, Long itemId);

  AvailabilityResponse availability(Long storeId, Long itemId, Long itemVariantId);

  OrderQuoteResponse quote(Long storeId, List<StoreOrderLineRequest> items);

  OrderResponse createOrder(Long storeId, CreateStoreOrderRequest request);

  OrderResponse getOrder(Long orderId);

  PaymentResponse pay(Long orderId, PaymentRequest request);

  RestockResponse restock(Long inventoryId, RestockRequest request);

  OrderResponse cancel(Long orderId);

  OrderResponse collect(Long orderId);

  WorkResponse assignWork(Long orderId, AssignWorkRequest request);

  WorkResponse updateWork(Long orderId, NpcWorkStatus status);

  BookingResponse book(Long storeId, BookingRequest request);

  BookingResponse cancelBooking(Long bookingId);
}
