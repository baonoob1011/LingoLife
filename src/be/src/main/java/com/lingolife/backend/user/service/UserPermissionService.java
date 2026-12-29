package com.lingolife.backend.user.service;

import java.util.List;
import java.util.Optional;

public interface UserPermissionService {

  Optional<Long> findUserIdByCognitoSub(String cognitoSub);

  List<String> getActiveRoleCodes(Long userId);

  List<String> getEffectivePermissionCodes(Long userId);

  void evictUserPermissions(Long userId);
}
