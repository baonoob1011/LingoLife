package com.lingolife.backend.multiplayer.simulation;

import com.lingolife.backend.multiplayer.domain.PlayerInputCommand;
import com.lingolife.backend.world.domain.SceneBounds;
import com.lingolife.backend.world.dto.response.SceneResponse;

/** Validates movement input payloads and enforces finite coordinates and scene bounds. */
public class MovementValidator {

  private static final double TWO_PI = Math.PI * 2.0;

  public boolean isValidInput(PlayerInputCommand cmd, long lastProcessedSequence) {
    if (cmd == null) {
      return false;
    }
    if (cmd.sequence() <= lastProcessedSequence) {
      return false;
    }
    return Double.isFinite(cmd.moveX())
        && Double.isFinite(cmd.moveZ())
        && Double.isFinite(cmd.rotationY());
  }

  public double normalizeRotation(double rotationY) {
    double r = rotationY % TWO_PI;
    if (r > Math.PI) {
      r -= TWO_PI;
    } else if (r < -Math.PI) {
      r += TWO_PI;
    }
    return r;
  }

  public double clamp(double value, double min, double max) {
    return Math.max(min, Math.min(max, value));
  }

  public boolean isWithinScene(SceneResponse scene, double x, double y, double z) {
    return scene != null && SceneBounds.from(scene).contains(x, y, z);
  }
}
