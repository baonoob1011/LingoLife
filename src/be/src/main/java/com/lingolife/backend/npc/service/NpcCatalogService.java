package com.lingolife.backend.npc.service;

import com.lingolife.backend.npc.dto.response.NpcDialogueScriptResponse;
import com.lingolife.backend.npc.dto.response.NpcResponse;
import java.util.List;

public interface NpcCatalogService {

  List<NpcResponse> findActiveByWorldAndScene(Long worldId, Long sceneId);

  List<NpcResponse> findActiveByWorldAndSceneCode(Long worldId, String sceneCode);

  List<NpcDialogueScriptResponse> findDialogueScriptsByBuilding(Long buildingId, String locale);
}
