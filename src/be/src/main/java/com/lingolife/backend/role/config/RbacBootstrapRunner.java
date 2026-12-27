package com.lingolife.backend.role.config;

import com.lingolife.backend.permission.entity.Permission;
import com.lingolife.backend.permission.repository.PermissionRepository;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.role.repository.RoleRepository;
import com.lingolife.backend.role.service.RolePermissionService;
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
@Order(1)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.bootstrap.enabled", havingValue = "true", matchIfMissing = true)
public class RbacBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG = LoggerFactory.getLogger(RbacBootstrapRunner.class);

  public static final String ROLE_PLAYER = "PLAYER";
  public static final String ROLE_ADMIN = "ADMIN";
  public static final String PERM_WORLD_ENTER = "WORLD_ENTER";
  public static final String PERM_PROFILE_READ = "PROFILE_READ";
  public static final String PERM_PROFILE_UPDATE = "PROFILE_UPDATE";
  public static final String PERM_SETTINGS_UPDATE = "SETTINGS_UPDATE";

  private final RoleRepository roleRepository;
  private final RolePermissionService rolePermissionService;
  private final PermissionRepository permissionRepository;

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    Permission worldEnter =
        ensurePermission(PERM_WORLD_ENTER, "Enter World", "world", "enter", "Enter the 3D city");
    Permission profileRead =
        ensurePermission(
            PERM_PROFILE_READ, "Read Profile", "profile", "read", "Read own player profile");
    Permission profileUpdate =
        ensurePermission(
            PERM_PROFILE_UPDATE,
            "Update Profile",
            "profile",
            "update",
            "Update own character name and avatar");
    Permission settingsUpdate =
        ensurePermission(
            PERM_SETTINGS_UPDATE,
            "Update Settings",
            "settings",
            "update",
            "Update own player audio and control settings");

    Role playerRole =
        roleRepository
            .findByCode(ROLE_PLAYER)
            .orElseGet(
                () ->
                    roleRepository.save(
                        Role.builder()
                            .code(ROLE_PLAYER)
                            .name("Player")
                            .description("Standard LifeLingo learner")
                            .systemRole(true)
                            .build()));
    rolePermissionService.grantPermissions(
        playerRole, worldEnter, profileRead, profileUpdate, settingsUpdate);

    Role adminRole =
        roleRepository
            .findByCode(ROLE_ADMIN)
            .orElseGet(
                () ->
                    roleRepository.save(
                        Role.builder()
                            .code(ROLE_ADMIN)
                            .name("Administrator")
                            .description("Platform administrator")
                            .systemRole(true)
                            .build()));
    rolePermissionService.grantPermissions(
        adminRole, worldEnter, profileRead, profileUpdate, settingsUpdate);

    LOG.info("Verified RBAC roles and permissions bootstrap data");
  }

  private Permission ensurePermission(
      String code, String name, String resource, String action, String description) {
    return permissionRepository
        .findByCode(code)
        .orElseGet(
            () ->
                permissionRepository.save(
                    Permission.builder()
                        .code(code)
                        .name(name)
                        .resource(resource)
                        .action(action)
                        .description(description)
                        .build()));
  }
}
