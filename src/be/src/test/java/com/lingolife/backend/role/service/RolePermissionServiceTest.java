package com.lingolife.backend.role.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import com.lingolife.backend.permission.entity.Permission;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.role.repository.RoleRepository;
import com.lingolife.backend.role.service.impl.RolePermissionServiceImpl;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

class RolePermissionServiceTest {
  @Test
  void addsPermissionsWithoutExposingTheMutableCollection() {
    Permission existing = Permission.builder().code("EXISTING").build();
    Permission added = Permission.builder().code("ADDED").build();
    Role role = Role.builder().permissions(new HashSet<>(Set.of(existing))).build();
    RoleRepository repository = mock(RoleRepository.class);
    RolePermissionService service = new RolePermissionServiceImpl(repository);
    service.grantPermissions(role, added, added);
    assertEquals(Set.of(existing, added), role.getPermissions());
    assertThrows(UnsupportedOperationException.class, () -> role.getPermissions().clear());
    verify(repository).save(role);
  }
}
