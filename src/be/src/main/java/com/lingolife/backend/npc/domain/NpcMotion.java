package com.lingolife.backend.npc.domain;

public record NpcMotion(
    Long id,
    Long sceneId,
    double x,
    double y,
    double z,
    double rotY,
    String movementState,
    long serverTick,
    long revision) {}
