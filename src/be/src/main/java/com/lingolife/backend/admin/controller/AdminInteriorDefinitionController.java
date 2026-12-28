package com.lingolife.backend.admin.controller;

import com.lingolife.backend.admin.service.AdminInteriorService;
import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.interior.dto.response.InteriorDefinitionResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/interior/definitions")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_CONTENT_MANAGE + "')")
public class AdminInteriorDefinitionController extends BaseController {
  private final AdminInteriorService service;

  @GetMapping
  public ResponseEntity<ApiResponse<List<InteriorDefinitionResponse>>> definitions() {
    return ok(service.definitions());
  }
}
