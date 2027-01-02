package com.lingolife.backend.npc.dto.response;

import java.util.List;

public record NpcDialogueResponse(
    String npcCode,
    String npcName,
    String roleCode,
    String reply,
    String mode,
    String provider,
    List<String> groundedTopics,
    String action,
    String suggestedProductCode,
    String suggestedVariantName) {}
