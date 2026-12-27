package com.lingolife.backend.world.service;

import com.lingolife.backend.world.dto.response.SceneResponse;
import com.lingolife.backend.world.dto.response.SpawnPointResponse;
import java.util.Optional;

public interface WorldCatalogService {

  SpawnPointResponse resolveDefaultPlayerEntrySpawn();

  Optional<SpawnPointResponse> findEntrySpawnForScene(Long sceneId);

  Optional<SceneResponse> findActiveSceneById(Long sceneId);

  Optional<SceneResponse> findActiveSceneByCode(String sceneCode);
}
