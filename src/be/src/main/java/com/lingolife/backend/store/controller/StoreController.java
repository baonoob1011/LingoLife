package com.lingolife.backend.store.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.store.dto.request.BookingRequest;
import com.lingolife.backend.store.dto.request.CreateStoreOrderRequest;
import com.lingolife.backend.store.dto.request.StoreQuoteRequest;
import com.lingolife.backend.store.dto.response.AvailabilityResponse;
import com.lingolife.backend.store.dto.response.BookingResponse;
import com.lingolife.backend.store.dto.response.CatalogItemDetails;
import com.lingolife.backend.store.dto.response.CatalogItemResponse;
import com.lingolife.backend.store.dto.response.CatalogResponse;
import com.lingolife.backend.store.dto.response.OrderQuoteResponse;
import com.lingolife.backend.store.dto.response.OrderResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogResponse;
import com.lingolife.backend.store.dto.response.StorePageResponse;
import com.lingolife.backend.store.service.StoreBusinessService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/stores")
@RequiredArgsConstructor
public class StoreController extends BaseController {
  private final StoreBusinessService service;

  @GetMapping("/by-code/{storeCode}/catalogs/{catalogCode}")
  @PreAuthorize("hasAuthority('" + PermissionCodes.STORE_READ + "')")
  public ResponseEntity<ApiResponse<StoreCatalogResponse>> catalogByCode(
      @PathVariable String storeCode,
      @PathVariable String catalogCode,
      @RequestParam(defaultValue = "en-US") String locale) {
    return ok(service.catalogByCode(storeCode, catalogCode, locale));
  }

  @GetMapping("/{storeId}/catalogs")
  @PreAuthorize("hasAuthority('" + PermissionCodes.STORE_READ + "')")
  public ResponseEntity<ApiResponse<List<CatalogResponse>>> catalogs(@PathVariable Long storeId) {
    return ok(service.catalogs(storeId));
  }

  @GetMapping("/{storeId}/catalogs/{catalogId}/items")
  @PreAuthorize("hasAuthority('" + PermissionCodes.STORE_READ + "')")
  public ResponseEntity<ApiResponse<StorePageResponse<CatalogItemResponse>>> items(
      @PathVariable Long storeId,
      @PathVariable Long catalogId,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return ok(service.catalogItems(storeId, catalogId, page, size));
  }

  @GetMapping("/{storeId}/items/{itemId}")
  @PreAuthorize("hasAuthority('" + PermissionCodes.STORE_READ + "')")
  public ResponseEntity<ApiResponse<CatalogItemDetails>> item(
      @PathVariable Long storeId, @PathVariable Long itemId) {
    return ok(service.itemDetails(storeId, itemId));
  }

  @GetMapping("/{storeId}/items/{itemId}/availability")
  @PreAuthorize("hasAuthority('" + PermissionCodes.STORE_READ + "')")
  public ResponseEntity<ApiResponse<AvailabilityResponse>> availability(
      @PathVariable Long storeId,
      @PathVariable Long itemId,
      @RequestParam(required = false) Long itemVariantId) {
    return ok(service.availability(storeId, itemId, itemVariantId));
  }

  @PostMapping("/{storeId}/quotes")
  @PreAuthorize("hasAuthority('" + PermissionCodes.STORE_READ + "')")
  public ResponseEntity<ApiResponse<OrderQuoteResponse>> quote(
      @PathVariable Long storeId, @Valid @RequestBody StoreQuoteRequest request) {
    return ok(service.quote(storeId, request.items()));
  }

  @PostMapping("/{storeId}/orders")
  @PreAuthorize("hasAuthority('" + PermissionCodes.STORE_ORDER + "')")
  public ResponseEntity<ApiResponse<OrderResponse>> order(
      @PathVariable Long storeId, @Valid @RequestBody CreateStoreOrderRequest request) {
    return created(service.createOrder(storeId, request));
  }

  @PostMapping("/{storeId}/bookings")
  @PreAuthorize("hasAuthority('" + PermissionCodes.STORE_ORDER + "')")
  public ResponseEntity<ApiResponse<BookingResponse>> book(
      @PathVariable Long storeId, @Valid @RequestBody BookingRequest request) {
    return created(service.book(storeId, request));
  }
}
