package com.lingolife.backend.multiplayer.domain;

public record PlayerInputCommand(
    long sequence,
    double moveX,
    double moveZ,
    boolean sprint,
    boolean jump,
    double rotationY,
    long clientTimeMs,
    Double posX,
    Double posY,
    Double posZ) {

  public PlayerInputCommand(
      long sequence,
      double moveX,
      double moveZ,
      boolean sprint,
      boolean jump,
      double rotationY,
      long clientTimeMs) {
    this(sequence, moveX, moveZ, sprint, jump, rotationY, clientTimeMs, null, null, null);
  }

  public boolean hasPosition() {
    return posX != null
        && posY != null
        && posZ != null
        && Double.isFinite(posX)
        && Double.isFinite(posY)
        && Double.isFinite(posZ);
  }
}
