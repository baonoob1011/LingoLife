package com.lingolife.backend.npc.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.npc.dto.request.NpcDialogueRequest;
import com.lingolife.backend.npc.dto.response.NpcDialogueResponse;
import com.lingolife.backend.npc.service.NpcDialogueService;
import com.lingolife.backend.permission.constant.PermissionCodes;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/npcs/{npcCode}/dialogue")
@RequiredArgsConstructor
public class NpcDialogueController extends BaseController {

  private final NpcDialogueService npcDialogueService;

  @PostMapping
  @PreAuthorize("hasAuthority('" + PermissionCodes.WORLD_ENTER + "')")
  public ResponseEntity<ApiResponse<NpcDialogueResponse>> converse(
      @PathVariable String npcCode, @Valid @RequestBody NpcDialogueRequest request) {
    return ok(npcDialogueService.converse(npcCode, request));
  }
}
