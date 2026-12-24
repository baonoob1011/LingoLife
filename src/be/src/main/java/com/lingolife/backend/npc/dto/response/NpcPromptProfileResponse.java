package com.lingolife.backend.npc.dto.response;

/**
 * Full server-side persona profile used by the dialogue orchestrator to build grounded LLM prompts.
 * Never expose {@code roleSystemPrompt} directly to browsers.
 */
public record NpcPromptProfileResponse(
    Long npcId,
    String npcCode,
    Long buildingId,
    Long roleId,
    String roleCode,
    String roleName,
    String roleSystemPrompt,
    String name,
    String personality,
    String backstory,
    String voiceKey,
    String language) {}
