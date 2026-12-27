package com.lingolife.backend.world.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.world.dto.response.BuildingEntranceResponse;
import com.lingolife.backend.world.dto.response.BuildingResponse;
import com.lingolife.backend.world.service.BuildingCatalogService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class BuildingController extends BaseController {
  private final BuildingCatalogService buildingCatalogService;

  @GetMapping("/api/worlds/{worldCode}/buildings")
  @PreAuthorize("hasAuthority('" + PermissionCodes.WORLD_ENTER + "')")
  public ResponseEntity<ApiResponse<List<BuildingResponse>>> byWorld(
      @PathVariable String worldCode) {
    return ok(buildingCatalogService.findByWorld(worldCode));
  }

  @GetMapping("/api/buildings/{code}")
  @PreAuthorize("hasAuthority('" + PermissionCodes.WORLD_ENTER + "')")
  public ResponseEntity<ApiResponse<BuildingResponse>> byCode(@PathVariable String code) {
    return ok(buildingCatalogService.findByCode(code));
  }

  @GetMapping("/api/buildings/{code}/entrances")
  @PreAuthorize("hasAuthority('" + PermissionCodes.WORLD_ENTER + "')")
  public ResponseEntity<ApiResponse<List<BuildingEntranceResponse>>> entrances(
      @PathVariable String code) {
    return ok(buildingCatalogService.findEntrances(code));
  }
}
