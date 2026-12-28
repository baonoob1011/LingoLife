package com.lingolife.backend.npc.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.npc.dto.response.NpcResponse;
import com.lingolife.backend.npc.mapper.NpcMapper;
import com.lingolife.backend.npc.repository.NpcRepository;
import com.lingolife.backend.npc.service.NpcCatalogService;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.repository.SceneRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class NpcCatalogServiceImpl implements NpcCatalogService {

  private static final Logger LOG = LoggerFactory.getLogger(NpcCatalogServiceImpl.class);

  private final NpcRepository npcRepository;

  private final SceneRepository sceneRepository;

  private final NpcMapper npcMapper;

  @Override
  @Transactional(readOnly = true)
  public List<NpcResponse> findActiveByWorldAndScene(Long worldId, Long sceneId) {
    Scene scene =
        sceneRepository
            .findByIdWithWorld(sceneId)
            .filter(candidate -> candidate.getWorld().getId().equals(worldId))
            .filter(candidate -> candidate.getStatus() == WorldStatus.ACTIVE)
            .filter(candidate -> candidate.getWorld().getStatus() == WorldStatus.ACTIVE)
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));

    return findActiveForScene(worldId, scene);
  }

  @Override
  @Transactional(readOnly = true)
  public List<NpcResponse> findActiveByWorldAndSceneCode(Long worldId, String sceneCode) {
    Scene scene =
        sceneRepository
            .findByCodeWithWorld(sceneCode)
            .filter(candidate -> candidate.getWorld().getId().equals(worldId))
            .filter(candidate -> candidate.getStatus() == WorldStatus.ACTIVE)
            .filter(candidate -> candidate.getWorld().getStatus() == WorldStatus.ACTIVE)
            .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
    return findActiveForScene(worldId, scene);
  }

  private List<NpcResponse> findActiveForScene(Long worldId, Scene scene) {
    long missingSpawnCount = npcRepository.countActiveWithoutSpawn(worldId, scene.getId());
    if (missingSpawnCount > 0) {
      LOG.warn(
          "Skipped {} active NPC records without spawn points in scene {}",
          missingSpawnCount,
          scene.getCode());
    }

    return npcRepository.findActiveForScene(worldId, scene.getId(), WorldStatus.ACTIVE).stream()
        .map(npcMapper::toResponse)
        .toList();
  }
}
