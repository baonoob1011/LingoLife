package com.lingolife.backend.ride.controller;

import com.lingolife.backend.ride.dto.request.Turn;
import com.lingolife.backend.ride.dto.response.RideView;
import com.lingolife.backend.ride.service.TaxiService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TaxiController {
  private final TaxiService service;

  TaxiController(TaxiService service) {
    this.service = service;
  }

  @PostMapping(value = "/api/taxi/session", headers = "X-Maple=1")
  ResponseEntity<RideView> session(
      @CookieValue(value = "maple_guest", required = false) String token) {
    var session = service.openSession(token);
    return ResponseEntity.ok().header("Set-Cookie", session.cookie()).body(session.view());
  }

  @PostMapping(value = "/api/taxi/turn", headers = "X-Maple=1")
  RideView turn(@CookieValue("maple_guest") String token, @Valid @RequestBody Turn t) {
    return service.guestTurn(token, t);
  }
}
