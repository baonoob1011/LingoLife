package com.lingolife.backend.npc.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.npc.dto.response.NpcResponse;
import com.lingolife.backend.npc.service.NpcCatalogService;
import com.lingolife.backend.permission.constant.PermissionCodes;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/worlds/{worldId}/scenes")
@RequiredArgsConstructor
public class NpcController extends BaseController {

  private final NpcCatalogService npcCatalogService;

  @GetMapping("/{sceneId}/npcs")
  @PreAuthorize("hasAuthority('" + PermissionCodes.WORLD_ENTER + "')")
  public ResponseEntity<ApiResponse<List<NpcResponse>>> byScene(
      @PathVariable Long worldId, @PathVariable Long sceneId) {
    return ok(npcCatalogService.findActiveByWorldAndScene(worldId, sceneId));
  }

  @GetMapping("/code/{sceneCode}/npcs")
  @PreAuthorize("hasAuthority('" + PermissionCodes.WORLD_ENTER + "')")
  public ResponseEntity<ApiResponse<List<NpcResponse>>> bySceneCode(
      @PathVariable Long worldId, @PathVariable String sceneCode) {
    return ok(npcCatalogService.findActiveByWorldAndSceneCode(worldId, sceneCode));
  }
}
