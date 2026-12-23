package com.lingolife.backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.lingolife.backend.ride.service.StoreService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class StoreTest {
  @Test
  void calculatesServerPrices() {
    assertEquals(623, StoreService.total(List.of(0, 0, 16)));
  }

  @Test
  void rejectsUnknownProducts() {
    assertThrows(ResponseStatusException.class, () -> StoreService.total(List.of(104)));
  }
}
