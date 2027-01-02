package com.lingolife.backend.permission.config;

import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.permission.entity.Permission;
import com.lingolife.backend.permission.repository.PermissionRepository;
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
public class PermissionBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG = LoggerFactory.getLogger(PermissionBootstrapRunner.class);

  private final PermissionRepository permissionRepository;

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    ensurePermission(PermissionCodes.SPEECH_USE, "Speech", "speech", "use", "Use voice chat");
    ensurePermission(
        PermissionCodes.WORLD_ENTER, "Enter World", "world", "enter", "Enter the 3D city");
    ensurePermission(
        PermissionCodes.PROFILE_READ,
        "Read Profile",
        "profile",
        "read",
        "Read own player profile and available avatars");
    ensurePermission(
        PermissionCodes.PROFILE_UPDATE,
        "Update Profile",
        "profile",
        "update",
        "Update own character name and avatar");
    ensurePermission(
        PermissionCodes.SETTINGS_UPDATE,
        "Update Settings",
        "settings",
        "update",
        "Update own player audio and control settings");
    ensurePermission(
        PermissionCodes.STORE_READ, "Read Stores", "store", "read", "Read store catalogs");
    ensurePermission(
        PermissionCodes.STORE_ORDER,
        "Place Store Orders",
        "store",
        "order",
        "Manage own store orders and bookings");
    ensurePermission(
        PermissionCodes.ADMIN_STORE_MANAGE,
        "Manage Store Work",
        "admin-store",
        "manage",
        "Assign and update store work");

    ensurePermission(
        PermissionCodes.ADMIN_DASHBOARD_READ,
        "Read Admin Dashboard",
        "admin-dashboard",
        "read",
        "Read platform overview metrics in admin console");
    ensurePermission(
        PermissionCodes.ADMIN_USER_READ,
        "Read Users",
        "admin-users",
        "read",
        "Read user accounts and roles in admin console");
    ensurePermission(
        PermissionCodes.ADMIN_USER_MANAGE,
        "Manage Users",
        "admin-users",
        "manage",
        "Manage user statuses and roles in admin console");
    ensurePermission(
        PermissionCodes.ADMIN_ROLE_READ,
        "Read Roles",
        "admin-roles",
        "read",
        "Read roles, Cognito groups, and permissions in admin console");
    ensurePermission(
        PermissionCodes.ADMIN_ROLE_MANAGE,
        "Manage Roles",
        "admin-roles",
        "manage",
        "Create, update, and delete roles and Cognito groups");
    ensurePermission(
        PermissionCodes.ADMIN_CONTENT_MANAGE,
        "Manage Content",
        "admin-content",
        "manage",
        "Manage world buildings and content in admin console");

    LOG.info("Verified permissions bootstrap data");
  }

  private void ensurePermission(
      String code, String name, String resource, String action, String description) {
    permissionRepository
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
