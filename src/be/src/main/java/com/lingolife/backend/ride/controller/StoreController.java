package com.lingolife.backend.ride.controller;

import com.lingolife.backend.ride.service.StoreService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class StoreController {
  private final StoreService service;

  public StoreController(StoreService service) {
    this.service = service;
  }

  public record Order(
      long revision,
      @NotNull @Size(min = 1, max = 60) List<Integer> items,
      @NotNull @Pattern(regexp = "Cash|Card") String method) {}

  @PostMapping(value = "/api/taxi/store", headers = "X-Maple=1")
  StoreService.Receipt purchase(
      @CookieValue("maple_guest") String token, @Valid @RequestBody Order order) {
    return service.buy(token, order.revision(), order.items(), order.method());
  }

  @PostMapping(value = "/api/taxi/store/room", headers = "X-Maple=1")
  StoreService.Room room(
      @CookieValue("maple_guest") String token, @RequestBody StoreService.Pose pose) {
    return service.enter(token, pose);
  }
}
