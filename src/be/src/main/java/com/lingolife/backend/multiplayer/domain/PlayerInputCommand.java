package com.lingolife.backend.multiplayer.domain;

public record PlayerInputCommand(
    long sequence,
    double moveX,
    double moveZ,
    boolean sprint,
    boolean jump,
    double rotationY,
    long clientTimeMs) {}
