package com.lingolife.backend.npc.service;

import com.lingolife.backend.npc.dto.response.NpcResponse;
import java.util.List;

public interface NpcCatalogService {

  List<NpcResponse> findActiveByWorldAndScene(Long worldId, Long sceneId);

  List<NpcResponse> findActiveByWorldAndSceneCode(Long worldId, String sceneCode);
}
