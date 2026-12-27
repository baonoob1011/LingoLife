package com.lingolife.backend.world.domain;

import com.lingolife.backend.world.dto.response.SceneResponse;
import com.lingolife.backend.world.entity.Scene;

public record SceneBounds(
    double minX, double minY, double minZ, double maxX, double maxY, double maxZ) {

  public static SceneBounds from(Scene scene) {
    return new SceneBounds(
        scene.getMinX(),
        scene.getMinY(),
        scene.getMinZ(),
        scene.getMaxX(),
        scene.getMaxY(),
        scene.getMaxZ());
  }

  public static SceneBounds from(SceneResponse scene) {
    return new SceneBounds(
        scene.minX(), scene.minY(), scene.minZ(), scene.maxX(), scene.maxY(), scene.maxZ());
  }

  public boolean contains(double x, double y, double z) {
    return Double.isFinite(x)
        && Double.isFinite(y)
        && Double.isFinite(z)
        && x >= minX
        && x <= maxX
        && y >= minY
        && y <= maxY
        && z >= minZ
        && z <= maxZ;
  }
}
