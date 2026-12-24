package com.lingolife.backend.npc.dto.response;

/** Public API representation of an active NPC employee (excludes internal system prompts). */
public record NpcEmployeeResponse(
    Long id,
    String npcCode,
    Long buildingId,
    Long roleId,
    String roleCode,
    String roleName,
    String name,
    String description,
    String personality,
    String backstory,
    String modelKey,
    String voiceKey,
    String language,
    double spawnX,
    double spawnY,
    double spawnZ,
    double rotationY,
    float interactionRadius) {}
