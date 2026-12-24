package com.lingolife.backend.world.entity.embeddable;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Reusable 3D transform embeddable compatible with Three.js (Y-up meters, Euler rotations in
 * radians).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Embeddable
public class Transform3D {
  @Column(name = "pos_x", nullable = false)
  private double positionX;

  @Column(name = "pos_y", nullable = false)
  private double positionY;

  @Column(name = "pos_z", nullable = false)
  private double positionZ;

  @Column(name = "rot_x", nullable = false)
  private double rotationX;

  @Column(name = "rot_y", nullable = false)
  private double rotationY;

  @Column(name = "rot_z", nullable = false)
  private double rotationZ;

  @Column(name = "scale_x", nullable = false)
  private double scaleX = 1.0;

  @Column(name = "scale_y", nullable = false)
  private double scaleY = 1.0;

  @Column(name = "scale_z", nullable = false)
  private double scaleZ = 1.0;

  public static Transform3D atPosition(double x, double y, double z) {
    return new Transform3D(x, y, z, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0);
  }

  public static Transform3D atPositionAndYaw(double x, double y, double z, double rotationY) {
    return new Transform3D(x, y, z, 0.0, rotationY, 0.0, 1.0, 1.0, 1.0);
  }
}
