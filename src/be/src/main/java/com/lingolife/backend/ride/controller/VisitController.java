package com.lingolife.backend.ride.controller;

import com.lingolife.backend.ride.service.VisitService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class VisitController {
  private final VisitService service;

  public VisitController(VisitService service) {
    this.service = service;
  }

  public record Request(
      @NotBlank @Size(max = 64) String location, @NotBlank @Size(max = 240) String text) {}

  @PostMapping(value = "/api/taxi/visits", headers = "X-Maple=1")
  List<String> visits(@CookieValue("maple_guest") String token) {
    return service.progress(token);
  }

  @PostMapping(value = "/api/taxi/counter", headers = "X-Maple=1")
  VisitService.Feedback order(
      @CookieValue("maple_guest") String token, @Valid @RequestBody Request input) {
    return service.request(token, input.location(), input.text());
  }
}
