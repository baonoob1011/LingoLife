package com.lingolife.backend.avatar.service.impl;

import com.lingolife.backend.avatar.dto.response.AvatarResponse;
import com.lingolife.backend.avatar.entity.Avatar;
import com.lingolife.backend.avatar.mapper.AvatarMapper;
import com.lingolife.backend.avatar.repository.AvatarRepository;
import com.lingolife.backend.avatar.service.AvatarService;
import com.lingolife.backend.common.config.CacheConfig;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AvatarServiceImpl implements AvatarService {

  private final AvatarRepository avatarRepository;

  private final AvatarMapper avatarMapper;

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = CacheConfig.CACHE_AVATARS, key = "'active-all'")
  public List<AvatarResponse> getActiveAvatars() {
    return avatarRepository.findAllByActiveTrueOrderByIdAsc().stream()
        .map(avatarMapper::toResponse)
        .toList();
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = CacheConfig.CACHE_AVATARS, key = "'active-' + #avatarId")
  public AvatarResponse getActiveAvatarById(Long avatarId) {
    Avatar avatar =
        avatarRepository
            .findByIdAndActiveTrue(avatarId)
            .orElseThrow(() -> new AppException(ErrorCode.AVATAR_NOT_FOUND));
    return avatarMapper.toResponse(avatar);
  }
}
