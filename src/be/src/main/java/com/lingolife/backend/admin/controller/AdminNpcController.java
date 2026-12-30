package com.lingolife.backend.admin.controller;

import com.lingolife.backend.admin.dto.response.AdminNpcKnowledgeResponse;
import com.lingolife.backend.admin.dto.response.AdminNpcResponse;
import com.lingolife.backend.admin.service.AdminNpcService;
import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/npcs")
@RequiredArgsConstructor
public class AdminNpcController extends BaseController {

  private final AdminNpcService adminNpcService;

  @GetMapping
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_CONTENT_MANAGE + "')")
  public ResponseEntity<ApiResponse<List<AdminNpcResponse>>> listNpcs() {
    return ok(adminNpcService.listNpcs());
  }

  @GetMapping("/knowledge")
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_CONTENT_MANAGE + "')")
  public ResponseEntity<ApiResponse<List<AdminNpcKnowledgeResponse>>> listKnowledge() {
    return ok(adminNpcService.listKnowledge());
  }
}
