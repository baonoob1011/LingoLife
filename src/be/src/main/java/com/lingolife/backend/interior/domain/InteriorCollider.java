package com.lingolife.backend.interior.domain;

/** A scene-space point transformed into the local XZ plane of an object. */
public record InteriorCollider(
    double xx,
    double xz,
    double xOffset,
    double zx,
    double zz,
    double zOffset,
    double halfX,
    double halfZ,
    double marginX,
    double marginZ) {

  public boolean blocks(double x, double z, double radius) {
    return Math.abs(xx * x + xz * z + xOffset) < halfX + radius * marginX
        && Math.abs(zx * x + zz * z + zOffset) < halfZ + radius * marginZ;
  }
}
