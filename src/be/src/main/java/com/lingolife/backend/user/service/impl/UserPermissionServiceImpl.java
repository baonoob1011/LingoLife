package com.lingolife.backend.user.service.impl;

import com.lingolife.backend.common.config.CacheConfig;
import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.user.service.UserPermissionService;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserPermissionServiceImpl implements UserPermissionService {

  private final UserRepository userRepository;

  @Override
  @Transactional(readOnly = true)
  @Cacheable(
      cacheNames = CacheConfig.CACHE_USER_PERMISSIONS,
      key = "'sub-' + #cognitoSub",
      unless = "#result == null")
  public Optional<Long> findUserIdByCognitoSub(String cognitoSub) {
    if (cognitoSub == null || cognitoSub.isBlank()) {
      return Optional.empty();
    }
    return userRepository.findByCognitoSub(cognitoSub).map(User::getId);
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = CacheConfig.CACHE_USER_PERMISSIONS, key = "'roles-' + #userId")
  public List<String> getActiveRoleCodes(Long userId) {
    return List.copyOf(userRepository.findActiveRoleCodes(userId));
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = CacheConfig.CACHE_USER_PERMISSIONS, key = "'perms-' + #userId")
  public List<String> getEffectivePermissionCodes(Long userId) {
    return List.copyOf(userRepository.findEffectivePermissionCodes(userId));
  }

  @Override
  @CacheEvict(cacheNames = CacheConfig.CACHE_USER_PERMISSIONS, allEntries = true)
  public void evictUserPermissions(Long userId) {
    // Cache eviction handled by Spring Cache annotation.
  }
}
