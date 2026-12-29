package com.lingolife.backend.multiplayer.simulation;

import com.lingolife.backend.interior.domain.InteriorCollider;
import com.lingolife.backend.multiplayer.config.MultiplayerProperties;
import com.lingolife.backend.multiplayer.domain.MovementState;
import com.lingolife.backend.multiplayer.domain.PlayerInputCommand;
import com.lingolife.backend.multiplayer.domain.PlayerRuntimeState;
import com.lingolife.backend.world.dto.response.SceneResponse;
import java.util.List;
import lombok.RequiredArgsConstructor;

/**
 * Authoritative fixed-timestep movement processor. Computes player position, velocity, jump arc,
 * grounding, and animation state strictly from validated movement intent.
 */
@RequiredArgsConstructor
public class MovementProcessor {

  private static final double INTERIOR_PLAYER_RADIUS = 0.29;

  private final MovementValidator validator;

  private final MultiplayerProperties properties;

  public boolean step(PlayerRuntimeState state, SceneResponse scene, double dtSeconds) {
    return step(state, scene, dtSeconds, List.of());
  }

  public boolean step(
      PlayerRuntimeState state,
      SceneResponse scene,
      double dtSeconds,
      List<InteriorCollider> colliders) {
    List<PlayerInputCommand> commands = state.drainInputs(8);
    if (commands.isEmpty()
        && state.isGrounded()
        && state.getMovementState() == MovementState.IDLE) {
      return false;
    }

    PlayerInputCommand latest = null;
    for (PlayerInputCommand cmd : commands) {
      if (validator.isValidInput(cmd, state.getLastProcessedInputSequence())) {
        latest = cmd;
      }
    }

    double posX = state.getPositionX();
    double posY = state.getPositionY();
    double posZ = state.getPositionZ();
    double velX = 0.0;
    double velY = state.getVelocityY();
    double velZ = 0.0;
    double rotY = state.getRotationY();
    boolean grounded = state.isGrounded();
    long seq = state.getLastProcessedInputSequence();

    boolean moving = false;
    boolean sprinting = false;

    if (latest != null) {
      seq = latest.sequence();
      rotY = validator.normalizeRotation(latest.rotationY());
      double inX = latest.moveX();
      double inZ = latest.moveZ();
      double mag = Math.hypot(inX, inZ);
      if (mag > 1e-4) {
        double scale = mag > 1.0 ? 1.0 / mag : 1.0;
        double dirX = inX * scale;
        double dirZ = inZ * scale;
        double speed = latest.sprint() ? properties.sprintSpeedMps() : properties.walkSpeedMps();
        velX = dirX * speed;
        velZ = dirZ * speed;
        moving = true;
        sprinting = latest.sprint();
      }
      if (latest.jump() && grounded) {
        velY = properties.jumpVelocityMps();
        grounded = false;
      }
    }

    if (!grounded) {
      velY -= properties.gravityMps2() * dtSeconds;
    }

    double nextX = posX + velX * dtSeconds;
    double nextY = posY + velY * dtSeconds;
    double nextZ = posZ + velZ * dtSeconds;

    if (latest != null && latest.hasPosition()) {
      double reportedX = latest.posX();
      double reportedY = Math.max(0.0, latest.posY());
      double reportedZ = latest.posZ();
      if (Math.hypot(reportedX - posX, reportedZ - posZ) <= 25.0) {
        nextX = reportedX;
        nextY = reportedY;
        nextZ = reportedZ;
      }
    }

    if (nextY <= 0.0) {
      nextY = 0.0;
      velY = 0.0;
      grounded = true;
    }

    if (scene != null) {
      nextX = validator.clamp(nextX, scene.minX(), scene.maxX());
      nextY = validator.clamp(nextY, Math.max(0.0, scene.minY()), scene.maxY());
      nextZ = validator.clamp(nextZ, scene.minZ(), scene.maxZ());
    }

    for (var collider : colliders) {
      if (collider.blocks(nextX, posZ, INTERIOR_PLAYER_RADIUS)) {
        nextX = posX;
        velX = 0;
        break;
      }
    }
    for (var collider : colliders) {
      if (collider.blocks(nextX, nextZ, INTERIOR_PLAYER_RADIUS)) {
        nextZ = posZ;
        velZ = 0;
        break;
      }
    }

    MovementState movementState;
    if (!grounded) {
      movementState = MovementState.JUMPING;
    } else if (moving) {
      movementState = sprinting ? MovementState.RUNNING : MovementState.WALKING;
    } else {
      movementState = MovementState.IDLE;
    }

    state.applySimulationStep(
        nextX, nextY, nextZ, velX, velY, velZ, rotY, grounded, movementState, seq);
    return true;
  }
}
