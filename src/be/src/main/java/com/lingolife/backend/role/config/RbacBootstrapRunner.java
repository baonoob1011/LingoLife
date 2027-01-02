package com.lingolife.backend.role.config;

import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.permission.entity.Permission;
import com.lingolife.backend.permission.repository.PermissionRepository;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.role.repository.RoleRepository;
import com.lingolife.backend.role.service.RolePermissionService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(2)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.bootstrap.enabled", havingValue = "true", matchIfMissing = true)
public class RbacBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG = LoggerFactory.getLogger(RbacBootstrapRunner.class);

  public static final String ROLE_PLAYER = "PLAYER";

  public static final String ROLE_ADMIN = "ADMIN";

  private static final List<String> PLAYER_PERMISSION_CODES =
      List.of(
          PermissionCodes.WORLD_ENTER,
          PermissionCodes.SPEECH_USE,
          PermissionCodes.PROFILE_READ,
          PermissionCodes.PROFILE_UPDATE,
          PermissionCodes.SETTINGS_UPDATE,
          PermissionCodes.STORE_READ,
          PermissionCodes.STORE_ORDER);

  private static final List<String> ADMIN_PERMISSION_CODES =
      List.of(
          PermissionCodes.WORLD_ENTER,
          PermissionCodes.SPEECH_USE,
          PermissionCodes.PROFILE_READ,
          PermissionCodes.PROFILE_UPDATE,
          PermissionCodes.SETTINGS_UPDATE,
          PermissionCodes.ADMIN_DASHBOARD_READ,
          PermissionCodes.ADMIN_USER_READ,
          PermissionCodes.ADMIN_USER_MANAGE,
          PermissionCodes.ADMIN_ROLE_READ,
          PermissionCodes.ADMIN_ROLE_MANAGE,
          PermissionCodes.ADMIN_CONTENT_MANAGE,
          PermissionCodes.STORE_READ,
          PermissionCodes.STORE_ORDER,
          PermissionCodes.ADMIN_STORE_MANAGE);

  private final RoleRepository roleRepository;

  private final RolePermissionService rolePermissionService;

  private final PermissionRepository permissionRepository;

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    Role playerRole = ensureSystemRole(ROLE_PLAYER, "Player", "Standard LifeLingo learner");
    grantByCodes(playerRole, PLAYER_PERMISSION_CODES);

    Role adminRole = ensureSystemRole(ROLE_ADMIN, "Administrator", "Platform administrator");
    grantByCodes(adminRole, ADMIN_PERMISSION_CODES);

    LOG.info("Verified system roles (PLAYER, ADMIN) and role-permission mappings");
  }

  private Role ensureSystemRole(String code, String name, String description) {
    return roleRepository
        .findByCode(code)
        .orElseGet(
            () ->
                roleRepository.save(
                    Role.builder()
                        .code(code)
                        .name(name)
                        .description(description)
                        .systemRole(true)
                        .build()));
  }

  private void grantByCodes(Role role, List<String> codes) {
    Permission[] permissions =
        codes.stream()
            .map(
                code ->
                    permissionRepository
                        .findByCode(code)
                        .orElseThrow(
                            () ->
                                new IllegalStateException(
                                    "Missing seeded permission code: " + code)))
            .toArray(Permission[]::new);
    rolePermissionService.grantPermissions(role, permissions);
  }
}
