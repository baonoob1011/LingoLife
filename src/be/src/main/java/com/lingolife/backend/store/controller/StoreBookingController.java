package com.lingolife.backend.store.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.store.dto.response.BookingResponse;
import com.lingolife.backend.store.service.StoreBusinessService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/store-bookings/{bookingId}")
@PreAuthorize("hasAuthority('" + PermissionCodes.STORE_ORDER + "')")
@RequiredArgsConstructor
public class StoreBookingController extends BaseController {
  private final StoreBusinessService service;

  @PostMapping("/cancel")
  public ResponseEntity<ApiResponse<BookingResponse>> cancel(@PathVariable Long bookingId) {
    return ok(service.cancelBooking(bookingId));
  }
}
