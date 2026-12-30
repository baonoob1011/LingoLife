package com.lingolife.backend.npc.service;

import com.lingolife.backend.npc.dto.request.NpcDialogueRequest;
import com.lingolife.backend.npc.dto.response.NpcDialogueResponse;

public interface NpcDialogueService {

  NpcDialogueResponse converse(String npcCode, NpcDialogueRequest request);
}
