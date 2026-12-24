package com.lingolife.backend.npc.service;

import com.lingolife.backend.npc.dto.response.NpcEmployeeResponse;
import com.lingolife.backend.npc.dto.response.NpcPromptProfileResponse;
import java.util.List;

/** Public service contract for querying active NPC directory profiles and server prompt configs. */
public interface NpcDirectoryService {
  List<NpcEmployeeResponse> listByBuilding(Long buildingId);

  NpcEmployeeResponse getById(Long npcId);

  NpcEmployeeResponse getByCode(String npcCode);

  NpcPromptProfileResponse getPromptProfile(Long npcId);
}
