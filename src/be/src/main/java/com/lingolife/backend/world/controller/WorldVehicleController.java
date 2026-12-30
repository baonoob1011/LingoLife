package com.lingolife.backend.world.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.world.dto.response.WorldVehicleResponse;
import com.lingolife.backend.world.service.WorldVehicleService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/worlds/{worldCode}/vehicles")
@RequiredArgsConstructor
public class WorldVehicleController extends BaseController {

  private final WorldVehicleService worldVehicleService;

  @GetMapping
  @PreAuthorize("hasAuthority('" + PermissionCodes.WORLD_ENTER + "')")
  public ResponseEntity<ApiResponse<List<WorldVehicleResponse>>> byWorld(
      @PathVariable String worldCode) {
    return ok(worldVehicleService.findByWorld(worldCode));
  }
}
