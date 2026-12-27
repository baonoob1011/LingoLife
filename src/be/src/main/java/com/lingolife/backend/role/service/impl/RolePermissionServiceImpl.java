package com.lingolife.backend.role.service.impl;

import com.lingolife.backend.permission.entity.Permission;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.role.repository.RoleRepository;
import com.lingolife.backend.role.service.RolePermissionService;
import java.util.Collections;
import java.util.HashSet;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class RolePermissionServiceImpl implements RolePermissionService {
  private final RoleRepository roleRepository;

  @Override
  @Transactional
  public void grantPermissions(Role role, Permission... permissions) {
    var updated = new HashSet<>(role.getPermissions());
    Collections.addAll(updated, permissions);
    role.setPermissions(updated);
    roleRepository.save(role);
  }
}
