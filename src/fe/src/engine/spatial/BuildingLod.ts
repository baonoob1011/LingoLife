import type { Aabb3D } from "./spatialTypes";

export type BuildingLodLevel = 0 | 1 | 2;

export interface BuildingLodThresholds {
  /** Near -> Medium switch distance (m) from camera to AABB boundary. */
  nearToMediumDist: number;
  /** Medium -> Near return distance (m) (hysteresis). */
  mediumToNearDist: number;
  /** Medium -> Far switch distance (m). */
  mediumToFarDist: number;
  /** Far -> Medium return distance (m) (hysteresis). */
  farToMediumDist: number;
  /** Minimum projected screen diameter (px) that keeps Near detail. */
  nearMinScreenPx: number;
  /** Minimum projected screen diameter (px) that keeps Medium detail. */
  mediumMinScreenPx: number;
}

export const DEFAULT_BUILDING_LOD_THRESHOLDS: BuildingLodThresholds = {
  nearToMediumDist: 28,
  mediumToNearDist: 22,
  mediumToFarDist: 70,
  farToMediumDist: 58,
  nearMinScreenPx: 140,
  mediumMinScreenPx: 48,
};

/**
 * Computes approximate projected screen size (in pixels) of a building AABB
 * from a camera at distance `cameraDist` with vertical projection factor
 * `projScale = (viewportHeight * 0.5) / tan(fovRad * 0.5)`.
 */
export function projectedAabbSizePx(
  aabb: Aabb3D,
  cameraDist: number,
  projScale: number,
): number {
  const dx = aabb.maxX - aabb.minX;
  const dy = aabb.maxY - aabb.minY;
  const dz = aabb.maxZ - aabb.minZ;
  const maxSpan = Math.max(dx, dy, dz);
  if (cameraDist <= 0.5) return maxSpan * projScale * 2;
  return (maxSpan / cameraDist) * projScale;
}

/**
 * Selects building LOD (0 = Near, 1 = Medium, 2 = Far) using camera-to-AABB
 * squared distance, approximate projected screen size, and hysteresis.
 * Zero allocations; safe for per-frame use.
 */
export function selectBuildingLod(
  cameraDistSq: number,
  projectedSizePx: number,
  currentLod: BuildingLodLevel,
  thresholds: BuildingLodThresholds = DEFAULT_BUILDING_LOD_THRESHOLDS,
): BuildingLodLevel {
  const nearToMedSq = thresholds.nearToMediumDist * thresholds.nearToMediumDist;
  const medToNearSq = thresholds.mediumToNearDist * thresholds.mediumToNearDist;
  const medToFarSq = thresholds.mediumToFarDist * thresholds.mediumToFarDist;
  const farToMedSq = thresholds.farToMediumDist * thresholds.farToMediumDist;

  if (currentLod === 0) {
    if (
      cameraDistSq > medToFarSq &&
      projectedSizePx < thresholds.mediumMinScreenPx
    ) {
      return 2;
    }
    if (
      cameraDistSq > nearToMedSq &&
      projectedSizePx < thresholds.nearMinScreenPx
    ) {
      return 1;
    }
    return 0;
  }

  if (currentLod === 1) {
    if (
      cameraDistSq <= medToNearSq ||
      projectedSizePx >= thresholds.nearMinScreenPx * 1.15
    ) {
      return 0;
    }
    if (
      cameraDistSq > medToFarSq &&
      projectedSizePx < thresholds.mediumMinScreenPx
    ) {
      return 2;
    }
    return 1;
  }

  // currentLod === 2 (Far)
  if (
    cameraDistSq <= medToNearSq ||
    projectedSizePx >= thresholds.nearMinScreenPx * 1.15
  ) {
    return 0;
  }
  if (
    cameraDistSq <= farToMedSq ||
    projectedSizePx >= thresholds.mediumMinScreenPx * 1.2
  ) {
    return 1;
  }
  return 2;
}
