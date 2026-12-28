package com.lingolife.backend.interior.helper;

import com.lingolife.backend.interior.domain.InteriorCollider;
import com.lingolife.backend.interior.entity.ObjectInstance;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/** Affine transforms using the same XYZ Euler order as Three.js. */
public final class InteriorTransforms {
  private final Map<Long, ObjectInstance> instances = new HashMap<>();

  private final Map<Long, double[]> matrices = new HashMap<>();

  public InteriorTransforms(Iterable<ObjectInstance> objects) {
    for (var object : objects) {
      instances.put(object.getId(), object);
    }
  }

  public InteriorCollider collider(ObjectInstance object, double halfX, double halfZ) {
    var matrix = matrix(object, new HashSet<>());
    if (matrix == null) {
      return null;
    }
    double a = matrix[0], b = matrix[1], c = matrix[2];
    double d = matrix[4], e = matrix[5], f = matrix[6];
    double g = matrix[8], h = matrix[9], i = matrix[10];
    double determinant = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    if (!Double.isFinite(determinant) || Math.abs(determinant) < 1e-12) {
      return null;
    }
    double xx = (e * i - f * h) / determinant;
    double xy = (c * h - b * i) / determinant;
    double xz = (b * f - c * e) / determinant;
    double zx = (d * h - e * g) / determinant;
    double zy = (b * g - a * h) / determinant;
    double zz = (a * e - b * d) / determinant;
    return new InteriorCollider(
        xx,
        xz,
        -(xx * matrix[3] + xy * matrix[7] + xz * matrix[11]),
        zx,
        zz,
        -(zx * matrix[3] + zy * matrix[7] + zz * matrix[11]),
        halfX,
        halfZ,
        Math.hypot(xx, xz),
        Math.hypot(zx, zz));
  }

  private double[] matrix(ObjectInstance object, Set<Long> visiting) {
    if (!"ACTIVE".equals(object.getStatus())) {
      return null;
    }
    var cached = matrices.get(object.getId());
    if (cached != null) {
      return cached;
    }
    if (!visiting.add(object.getId()) || "WORLD".equals(object.getCoordinateSpace())) {
      return null;
    }
    double a = Math.cos(object.getRotX()), b = Math.sin(object.getRotX());
    double c = Math.cos(object.getRotY()), d = Math.sin(object.getRotY());
    double e = Math.cos(object.getRotZ()), f = Math.sin(object.getRotZ());
    double sx = object.getScaleX(), sy = object.getScaleY(), sz = object.getScaleZ();
    double[] local = {
      c * e * sx, -c * f * sy, d * sz, object.getPosX(),
      (a * f + b * e * d) * sx, (a * e - b * f * d) * sy, -b * c * sz, object.getPosY(),
      (b * f - a * e * d) * sx, (b * e + a * f * d) * sy, a * c * sz, object.getPosZ()
    };
    if (object.getParentInstance() != null) {
      var parent = instances.get(object.getParentInstance().getId());
      var parentMatrix = parent == null ? null : matrix(parent, visiting);
      if (parentMatrix == null) {
        return null;
      }
      double[] result = new double[12];
      for (int row = 0; row < 3; row++) {
        for (int col = 0; col < 4; col++) {
          for (int k = 0; k < 3; k++) {
            result[row * 4 + col] += parentMatrix[row * 4 + k] * local[k * 4 + col];
          }
          if (col == 3) {
            result[row * 4 + col] += parentMatrix[row * 4 + 3];
          }
        }
      }
      local = result;
    }
    matrices.put(object.getId(), local);
    return local;
  }
}
