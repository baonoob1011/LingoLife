import { distanceSqPointToAabbXZ } from "../spatial/WorldSpatialIndex";
import type { Aabb3D } from "../spatial/spatialTypes";
import type { StreamingQualityConfig } from "./StreamingConfig";

export interface MotionSample {
  x: number;

  z: number;

  vx: number;

  vz: number;

  speed: number;

  moveDirX: number;

  moveDirZ: number;

  camForwardX: number;

  camForwardZ: number;

  predictedX: number;

  predictedZ: number;
}

export interface ChunkPriorityResult {
  priority: number;

  distToPlayer: number;

  distToPredicted: number;

  zone: "RENDER" | "WARMUP" | "PRELOAD" | "CACHE" | "EVICT";
}

/**
 * Computes predicted future position from live player position, velocity,
 * and streaming look-ahead horizon (clamped to avoid overshoot on sudden spikes).
 */
export function computePredictedMotion(
  x: number,
  z: number,
  prevX: number,
  prevZ: number,
  dtSeconds: number,
  camForwardX: number,
  camForwardZ: number,
  predictionSeconds: number,
): MotionSample {
  const safeDt = Math.max(0.016, dtSeconds);
  const rawVx = (x - prevX) / safeDt;
  const rawVz = (z - prevZ) / safeDt;
  const rawSpeed = Math.hypot(rawVx, rawVz);
  // Clamp against teleport spikes (>15 m/s) so prediction stays physically bounded
  const clampedSpeed = Math.min(rawSpeed, 12.0);
  const scale = rawSpeed > 1e-4 ? clampedSpeed / rawSpeed : 0;
  const vx = rawVx * scale;
  const vz = rawVz * scale;
  const moveDirX = clampedSpeed > 0.15 ? vx / clampedSpeed : 0;
  const moveDirZ = clampedSpeed > 0.15 ? vz / clampedSpeed : 0;

  // When standing still, bias look-ahead gently along camera forward direction
  const predX =
    clampedSpeed > 0.15
      ? x + vx * predictionSeconds
      : x + camForwardX * Math.min(18, predictionSeconds * 5);
  const predZ =
    clampedSpeed > 0.15
      ? z + vz * predictionSeconds
      : z + camForwardZ * Math.min(18, predictionSeconds * 5);

  return {
    x,
    z,
    vx,
    vz,
    speed: clampedSpeed,
    moveDirX,
    moveDirZ,
    camForwardX,
    camForwardZ,
    predictedX: predX,
    predictedZ: predZ,
  };
}

/**
 * Scores a chunk across the 5-tier priority hierarchy:
 * 1. Chunk containing player (highest)
 * 2. Chunk containing predicted position
 * 3. Chunk aligned with movement direction
 * 4. Chunk aligned with camera forward direction
 * 5. Neighboring chunks by proximity
 */
export function scoreChunkPriority(
  aabb: Aabb3D,
  centerX: number,
  centerZ: number,
  motion: MotionSample,
  config: StreamingQualityConfig,
): ChunkPriorityResult {
  const distToPlayer = Math.sqrt(
    distanceSqPointToAabbXZ(motion.x, motion.z, aabb),
  );
  const distToPredicted = Math.sqrt(
    distanceSqPointToAabbXZ(motion.predictedX, motion.predictedZ, aabb),
  );
  const effectiveDist = Math.min(distToPlayer, distToPredicted);

  let zone: ChunkPriorityResult["zone"];
  if (distToPlayer <= config.renderDistance + config.hysteresis) {
    zone = "RENDER";
  } else if (effectiveDist <= config.warmupDistance) {
    zone = "WARMUP";
  } else if (effectiveDist <= config.preloadDistance) {
    zone = "PRELOAD";
  } else if (distToPlayer <= config.unloadDistance) {
    zone = "CACHE";
  } else {
    zone = "EVICT";
  }

  let priority = 0;
  if (distToPlayer === 0) priority += 1000;
  if (distToPredicted === 0) priority += 600;

  const toX = centerX - motion.x;
  const toZ = centerZ - motion.z;
  const toLen = Math.hypot(toX, toZ);
  if (toLen > 1e-4) {
    const nx = toX / toLen;
    const nz = toZ / toLen;
    if (motion.speed > 0.15) {
      const moveDot = nx * motion.moveDirX + nz * motion.moveDirZ;
      if (moveDot > 0) priority += moveDot * 260;
    }
    const camDot = nx * motion.camForwardX + nz * motion.camForwardZ;
    if (camDot > 0) priority += camDot * 140;
  }

  priority += Math.max(0, 200 - effectiveDist);
  return { priority, distToPlayer, distToPredicted, zone };
}
