package com.lingolife.backend.grabbike.controller;

import com.lingolife.backend.grabbike.dto.GrabBikeDtos.BookRideRequest;
import com.lingolife.backend.grabbike.dto.GrabBikeDtos.GrabBikeRideResponse;
import com.lingolife.backend.grabbike.dto.GrabBikeDtos.GrabBikeSyncDto;
import com.lingolife.backend.grabbike.dto.GrabBikeDtos.TransitionRideRequest;
import com.lingolife.backend.grabbike.service.GrabBikeService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/grabbike")
@RequiredArgsConstructor
public class GrabBikeController {

  private final GrabBikeService service;

  @PostMapping("/rides")
  @ResponseStatus(HttpStatus.CREATED)
  public GrabBikeRideResponse bookRide(@RequestBody BookRideRequest request) {
    return service.bookRide(request);
  }

  @PatchMapping("/rides/{id}/state")
  public GrabBikeRideResponse transitionRide(
      @PathVariable Long id, @RequestBody TransitionRideRequest request) {
    return service.transitionRide(id, request);
  }

  @GetMapping("/rides")
  public List<GrabBikeRideResponse> listHistory(@RequestParam String passengerId) {
    return service.listHistory(passengerId);
  }

  @PostMapping("/sync")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void publishSnapshot(@RequestBody GrabBikeSyncDto snapshot) {
    service.updateLiveSnapshot(snapshot);
  }

  @GetMapping("/sync")
  public List<GrabBikeSyncDto> getAoiSnapshots(@RequestParam double x, @RequestParam double z) {
    return service.getAoiSnapshots(x, z);
  }
}
