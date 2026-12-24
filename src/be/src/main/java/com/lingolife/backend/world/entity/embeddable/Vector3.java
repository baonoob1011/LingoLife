package com.lingolife.backend.world.entity.embeddable;

import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Reusable 3D vector/position embeddable in Three.js Y-up meters. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Embeddable
public class Vector3 {
  private double x;
  private double y;
  private double z;

  public static Vector3 zero() {
    return new Vector3(0.0, 0.0, 0.0);
  }
}
