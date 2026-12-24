package com.lingolife.backend.world.entity.embeddable;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Axis-aligned 3D bounding box (AABB) in meters for world, scene, and zone extents. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Embeddable
public class BoundingBox3D {
  @Column(name = "min_x", nullable = false)
  private double minX;

  @Column(name = "min_y", nullable = false)
  private double minY;

  @Column(name = "min_z", nullable = false)
  private double minZ;

  @Column(name = "max_x", nullable = false)
  private double maxX;

  @Column(name = "max_y", nullable = false)
  private double maxY;

  @Column(name = "max_z", nullable = false)
  private double maxZ;
}
