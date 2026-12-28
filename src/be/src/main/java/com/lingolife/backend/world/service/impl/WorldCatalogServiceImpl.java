package com.lingolife.backend.world.service.impl;

import com.lingolife.backend.common.config.CacheConfig;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.world.domain.SceneBounds;
import com.lingolife.backend.world.dto.response.SceneResponse;
import com.lingolife.backend.world.dto.response.SpawnPointResponse;
import com.lingolife.backend.world.entity.Scene;
import com.lingolife.backend.world.entity.SpawnPoint;
import com.lingolife.backend.world.enums.SceneType;
import com.lingolife.backend.world.enums.SpawnType;
import com.lingolife.backend.world.enums.WorldStatus;
import com.lingolife.backend.world.mapper.WorldMapper;
import com.lingolife.backend.world.repository.SceneRepository;
import com.lingolife.backend.world.repository.SpawnPointRepository;
import com.lingolife.backend.world.service.WorldCatalogService;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class WorldCatalogServiceImpl implements WorldCatalogService {

  private final SceneRepository sceneRepository;

  private final SpawnPointRepository spawnPointRepository;

  private final WorldMapper worldMapper;

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = CacheConfig.CACHE_SPAWN_POINTS, key = "'default-player-entry'")
  public SpawnPointResponse resolveDefaultPlayerEntrySpawn() {
    List<SpawnPoint> spawns =
        spawnPointRepository.findValidEntrySpawns(
            SpawnType.PLAYER_ENTRY, WorldStatus.ACTIVE, SceneType.OUTDOOR);
    for (SpawnPoint sp : spawns) {
      if (isValidSpawn(sp)) {
        return worldMapper.toSpawnResponse(sp);
      }
    }
    throw new AppException(ErrorCode.SPAWN_POINT_NOT_CONFIGURED);
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = CacheConfig.CACHE_SPAWN_POINTS, key = "'scene-entry-' + #sceneId")
  public Optional<SpawnPointResponse> findEntrySpawnForScene(Long sceneId) {
    List<SpawnPoint> spawns =
        spawnPointRepository.findBySceneIdAndSpawnTypeActive(
            sceneId, SpawnType.PLAYER_ENTRY, WorldStatus.ACTIVE);
    for (SpawnPoint sp : spawns) {
      if (isValidSpawn(sp)) {
        return Optional.of(worldMapper.toSpawnResponse(sp));
      }
    }
    return Optional.empty();
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = CacheConfig.CACHE_SCENES, key = "'id-' + #sceneId")
  public Optional<SceneResponse> findActiveSceneById(Long sceneId) {
    return sceneRepository
        .findByIdWithWorld(sceneId)
        .filter(
            s ->
                s.getStatus() == WorldStatus.ACTIVE
                    && s.getWorld().getStatus() == WorldStatus.ACTIVE)
        .map(worldMapper::toSceneResponse);
  }

  @Override
  @Transactional(readOnly = true)
  @Cacheable(cacheNames = CacheConfig.CACHE_SCENES, key = "'code-' + #sceneCode")
  public Optional<SceneResponse> findActiveSceneByCode(String sceneCode) {
    return sceneRepository
        .findByCodeWithWorld(sceneCode)
        .filter(
            s ->
                s.getStatus() == WorldStatus.ACTIVE
                    && s.getWorld().getStatus() == WorldStatus.ACTIVE)
        .map(worldMapper::toSceneResponse);
  }

  private static boolean isValidSpawn(SpawnPoint sp) {
    Scene scene = sp.getScene();
    return Double.isFinite(sp.getPosX())
        && Double.isFinite(sp.getPosY())
        && Double.isFinite(sp.getPosZ())
        && Double.isFinite(sp.getRotY())
        && SceneBounds.from(scene).contains(sp.getPosX(), sp.getPosY(), sp.getPosZ());
  }
}
