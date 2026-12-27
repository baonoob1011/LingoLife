package com.lingolife.backend.user.service;

import java.util.List;

public interface UserPermissionService {

  List<String> getActiveRoleCodes(Long userId);

  List<String> getEffectivePermissionCodes(Long userId);

  void evictUserPermissions(Long userId);
}
