package com.lingolife.backend.npc.service;

import com.lingolife.backend.npc.dto.NpcEmployeeDto;
import com.lingolife.backend.npc.dto.NpcPromptProfileDto;
import java.util.List;

/** Public service contract for querying active NPC directory profiles and server prompt configs. */
public interface NpcDirectoryService {
  List<NpcEmployeeDto> listByBuilding(Long buildingId);

  NpcEmployeeDto getById(Long npcId);

  NpcEmployeeDto getByCode(String npcCode);

  NpcPromptProfileDto getPromptProfile(Long npcId);
}
