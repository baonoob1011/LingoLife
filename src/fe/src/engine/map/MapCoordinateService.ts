import { bounds } from "../city";
import { registry } from "../buildings";
import {
  EUROPEAN_PARK_BOUNDS,
  EAST_PARK_DISTRICT_BOUNDS,
  SOUTH_DISTRICT_BOUNDS,
} from "../southExtension";

export interface WorldBounds {
  minX: number;

  maxX: number;

  minZ: number;

  maxZ: number;

  width: number;

  depth: number;

  centerX: number;

  centerZ: number;
  /** Square orthographic capture span so aspect ratio is always 1:1 without distortion. */
  span: number;

  halfSpan: number;

  orthoMinX: number;

  orthoMaxX: number;

  orthoMinZ: number;

  orthoMaxZ: number;
}

export interface MapPoint {
  u: number;

  v: number;
}

export interface PlayerMapPosition extends MapPoint {
  /** Clockwise degrees from North (0 = facing -Z North, 90 = East, 180 = South, 270 = West). */
  headingDeg: number;
}

const CAPTURE_PADDING = 8;

export function getWorldBounds(): WorldBounds {
  const [rawMinX, rawMinZ, rawMaxX, rawMaxZ] = bounds;
  const minX = Math.min(
    rawMinX,
    SOUTH_DISTRICT_BOUNDS.minX,
    EAST_PARK_DISTRICT_BOUNDS.minX,
  );
  const minZ = Math.min(
    rawMinZ,
    SOUTH_DISTRICT_BOUNDS.minZ,
    EAST_PARK_DISTRICT_BOUNDS.minZ,
  );
  const maxX = Math.max(
    rawMaxX,
    SOUTH_DISTRICT_BOUNDS.maxX,
    EAST_PARK_DISTRICT_BOUNDS.maxX,
  );
  const maxZ = Math.max(
    rawMaxZ,
    SOUTH_DISTRICT_BOUNDS.maxZ,
    EAST_PARK_DISTRICT_BOUNDS.maxZ,
  );
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const span = Math.max(width, depth) + CAPTURE_PADDING * 2;
  const halfSpan = span / 2;
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    width,
    depth,
    centerX,
    centerZ,
    span,
    halfSpan,
    orthoMinX: centerX - halfSpan,
    orthoMaxX: centerX + halfSpan,
    orthoMinZ: centerZ - halfSpan,
    orthoMaxZ: centerZ + halfSpan,
  };
}

/**
 * Returns the bounds required to display every static city landmark and POI.
 * The broad district bounds also include perimeter-road padding that may extend
 * beyond the baked overview without containing additional map content.
 */
export function getMapContentBounds() {
  const [rawMinX, rawMinZ, rawMaxX, rawMaxZ] = bounds;

  return {
    minX: Math.min(
      rawMinX,
      SOUTH_DISTRICT_BOUNDS.minX,
      EUROPEAN_PARK_BOUNDS.minX,
    ),
    maxX: Math.max(
      rawMaxX,
      SOUTH_DISTRICT_BOUNDS.maxX,
      EUROPEAN_PARK_BOUNDS.maxX,
    ),
    minZ: Math.min(
      rawMinZ,
      SOUTH_DISTRICT_BOUNDS.minZ,
      EUROPEAN_PARK_BOUNDS.minZ,
    ),
    maxZ: Math.max(
      rawMaxZ,
      SOUTH_DISTRICT_BOUNDS.maxZ,
      EUROPEAN_PARK_BOUNDS.maxZ,
    ),
  };
}

/**
 * Converts Three.js world (x, z) to 2D map coordinates in [0..mapSize].
 * +X maps right (East), -Z maps up (North), +Z maps down (South).
 */
export function worldToMap(
  x: number,
  z: number,
  mapSize = 1,
  worldBounds: WorldBounds = getWorldBounds(),
): MapPoint {
  const u = ((x - worldBounds.orthoMinX) / worldBounds.span) * mapSize;
  const v = ((z - worldBounds.orthoMinZ) / worldBounds.span) * mapSize;
  return { u, v };
}

/**
 * Exact inverse of worldToMap: converts 2D map coordinates [0..mapSize] back to Three.js (x, z).
 */
export function mapToWorld(
  u: number,
  v: number,
  mapSize = 1,
  worldBounds: WorldBounds = getWorldBounds(),
): { x: number; z: number } {
  const x = worldBounds.orthoMinX + (u / mapSize) * worldBounds.span;
  const z = worldBounds.orthoMinZ + (v / mapSize) * worldBounds.span;
  return { x, z };
}

/**
 * Converts player world pose (x, z, Three.js camera.rotation.y) to map coordinates + compass heading.
 * In Three.js right-handed coordinates:
 *   yaw = 0       -> looking along -Z (North, 0 deg)
 *   yaw = +PI/2   -> turned left toward -X (West, 270 deg / -90 deg)
 *   yaw = -PI/2   -> turned right toward +X (East, 90 deg)
 */
export function getPlayerMapPosition(
  x: number,
  z: number,
  yaw: number,
  mapSize = 1,
  worldBounds: WorldBounds = getWorldBounds(),
): PlayerMapPosition {
  const { u, v } = worldToMap(x, z, mapSize, worldBounds);
  const rawDeg = ((-yaw * 180) / Math.PI) % 360;
  const headingDeg = (rawDeg + 360) % 360;
  return { u, v, headingDeg };
}

/**
 * Resolves a building's actual entrance portal from the 3D building registry into unified map coordinates.
 */
export function getBuildingEntrancePosition(
  buildingId: string,
  mapSize = 1,
  worldBounds: WorldBounds = getWorldBounds(),
): (MapPoint & { x: number; z: number }) | null {
  const b = registry.find((item) => item.buildingId === buildingId);
  if (!b) return null;
  const [x, z] = b.entrancePortal;
  const { u, v } = worldToMap(x, z, mapSize, worldBounds);
  return { x, z, u, v };
}
