package com.lingolife.backend.multiplayer.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.atomic.AtomicLong;
import lombok.Getter;

/**
 * In-memory authoritative runtime state for an online player. Never a JPA entity.
 *
 * <p>WebSocket threads only enqueue validated {@link PlayerInputCommand} instances into {@code
 * inputQueue} and update {@code lastActivityTimeMs}. All position, velocity, scene, and spatial
 * state mutations happen exclusively on the single authoritative {@code GameLoop} thread.
 */
@Getter
public class PlayerRuntimeState {

  private final Long playerId;

  private final Long userId;

  private final String characterName;

  private final String avatarCode;

  private final String avatarModelUrl;

  private final ArrayBlockingQueue<PlayerInputCommand> inputQueue;

  private final AtomicLong checkpointSequence = new AtomicLong(0L);

  private volatile Long worldId;

  private Long sceneId;

  private String sceneCode;

  private double positionX;

  private double positionY;

  private double positionZ;

  private double velocityX;

  private double velocityY;

  private double velocityZ;

  private double rotationY;

  private boolean grounded = true;

  private MovementState movementState = MovementState.IDLE;

  private String animationState = "IDLE";

  private SpatialCellKey spatialCell;

  private long lastProcessedInputSequence;

  private volatile long lastActivityTimeMs;

  private boolean dirty;

  private long lastCheckpointSavedMs;

  public PlayerRuntimeState(
      Long playerId,
      Long userId,
      String characterName,
      String avatarCode,
      String avatarModelUrl,
      Long worldId,
      Long sceneId,
      String sceneCode,
      double positionX,
      double positionY,
      double positionZ,
      double rotationY,
      int maxInputQueueSize,
      long nowMs) {
    this.playerId = playerId;
    this.userId = userId;
    this.characterName = characterName;
    this.avatarCode = avatarCode;
    this.avatarModelUrl = avatarModelUrl;
    this.worldId = worldId;
    this.sceneId = sceneId;
    this.sceneCode = sceneCode;
    this.positionX = positionX;
    this.positionY = positionY;
    this.positionZ = positionZ;
    this.rotationY = rotationY;
    this.inputQueue = new ArrayBlockingQueue<>(Math.max(4, maxInputQueueSize));
    this.lastActivityTimeMs = nowMs;
    this.lastCheckpointSavedMs = nowMs;
  }

  public boolean enqueueInput(PlayerInputCommand command) {
    return inputQueue.offer(command);
  }

  public List<PlayerInputCommand> drainInputs(int maxBatch) {
    List<PlayerInputCommand> batch = new ArrayList<>(Math.min(maxBatch, inputQueue.size()));
    inputQueue.drainTo(batch, maxBatch);
    return batch;
  }

  public void touchActivity(long nowMs) {
    this.lastActivityTimeMs = nowMs;
  }

  public void applySimulationStep(
      double posX,
      double posY,
      double posZ,
      double velX,
      double velY,
      double velZ,
      double rotY,
      boolean grounded,
      MovementState movementState,
      long inputSequence) {
    boolean moved =
        Math.abs(posX - this.positionX) > 1e-4
            || Math.abs(posY - this.positionY) > 1e-4
            || Math.abs(posZ - this.positionZ) > 1e-4
            || Math.abs(rotY - this.rotationY) > 1e-4;
    this.positionX = posX;
    this.positionY = posY;
    this.positionZ = posZ;
    this.velocityX = velX;
    this.velocityY = velY;
    this.velocityZ = velZ;
    this.rotationY = rotY;
    this.grounded = grounded;
    this.movementState = movementState;
    this.animationState = movementState.name();
    if (inputSequence > this.lastProcessedInputSequence) {
      this.lastProcessedInputSequence = inputSequence;
    }
    if (moved) {
      this.dirty = true;
      this.checkpointSequence.incrementAndGet();
    }
  }

  public void applySceneTransition(
      Long worldId,
      Long sceneId,
      String sceneCode,
      double posX,
      double posY,
      double posZ,
      double rotY) {
    this.worldId = worldId;
    this.sceneId = sceneId;
    this.sceneCode = sceneCode;
    this.positionX = posX;
    this.positionY = posY;
    this.positionZ = posZ;
    this.velocityX = 0.0;
    this.velocityY = 0.0;
    this.velocityZ = 0.0;
    this.rotationY = rotY;
    this.grounded = true;
    this.movementState = MovementState.IDLE;
    this.animationState = MovementState.IDLE.name();
    this.inputQueue.clear();
    this.dirty = true;
    this.checkpointSequence.incrementAndGet();
  }

  public void updateSpatialCell(SpatialCellKey newCell) {
    this.spatialCell = newCell;
  }

  public void markCheckpointPersisted(long nowMs) {
    this.dirty = false;
    this.lastCheckpointSavedMs = nowMs;
  }

  public long currentCheckpointSeq() {
    return checkpointSequence.get();
  }
}
