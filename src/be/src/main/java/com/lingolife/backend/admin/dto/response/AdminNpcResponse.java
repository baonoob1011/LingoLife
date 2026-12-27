package com.lingolife.backend.admin.dto.response;

import com.lingolife.backend.npc.enums.NpcType;

public record AdminNpcResponse(
    Long id,
    String npcCode,
    String name,
    NpcType npcType,
    String roleCode,
    String sceneCode,
    String buildingCode,
    String modelKey,
    boolean active) {}
