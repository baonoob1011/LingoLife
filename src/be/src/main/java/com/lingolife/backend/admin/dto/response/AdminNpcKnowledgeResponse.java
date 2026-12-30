package com.lingolife.backend.admin.dto.response;

public record AdminNpcKnowledgeResponse(
    Long id,
    String topic,
    String content,
    String language,
    int priority,
    boolean active,
    String buildingCode,
    String buildingName,
    String roleCode,
    String npcCode,
    String npcName) {}
