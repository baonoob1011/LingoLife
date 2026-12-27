package com.lingolife.backend.npc.dto.response;

import com.lingolife.backend.npc.enums.NpcType;

public record NpcResponse(
    Long id,
    String npcCode,
    String name,
    NpcType npcType,
    String roleCode,
    Long sceneId,
    Long buildingId,
    String modelKey,
    Long modelAssetId,
    double interactionRadius,
    NpcVectorResponse position,
    NpcVectorResponse rotation) {}
