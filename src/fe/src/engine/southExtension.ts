import type { BufferGeometry } from "three";

export type Aabb2D = readonly [number, number, number, number];

/**
 * Exact bounding volume of the Middle South Avenue road barrier in
 * `County.glb` (`Extensions` mesh) at `x ≈ 23.8, z ≈ 16.165`.
 */
export const SOUTH_GATE_BARRIER_BOX = {
  minX: 20.0,
  maxX: 27.6,
  minZ: 16.0,
  maxZ: 16.65,
  minPeakY: 0.08,
} as const;

/**
 * Perfectly symmetric Grand Cathedral Precinct lot (`34.8m × 18.0m`, centered
 * at `x = 0, z = 28.6`) between West Avenue (`x = -18.4`) and Middle South
 * Avenue (`x = +18.4`).
 *
 * - East frontage (`18.0m`): `6.0m` north fence + `6.0m` centered Grand Arch
 *   Gate (`z = 25.6..31.6`) + `6.0m` south fence.
 * - South frontage (`34.8m`): `15.6m` west fence + `3.6m` centered South Gate
 *   (`x = -1.8..+1.8`) + `15.6m` east fence.
 */
export const CHURCH_PRECINCT_BOUNDS = {
  minX: -17.4,
  maxX: 17.4,
  minZ: 19.6,
  maxZ: 37.6,
  centerX: 0.0,
  centerZ: 28.6,
  eastGateMinZ: 25.6,
  eastGateMaxZ: 31.6,
  southGateMinX: -1.8,
  southGateMaxX: 1.8,
} as const;

/** Gateway corridor bridging `z = 15.5..19.6` cleanly between Taxi Stand and Medical Clinic. */
export const SOUTH_GATE_CORRIDOR = {
  minX: 17.85,
  maxX: 29.3,
  minZ: 15.5,
  maxZ: 19.6,
} as const;

/**
 * Walkable cobblestone promenade lane along the North Cathedral Christmas
 * Market Walk (`z = 17.85..19.6`) right in front of the market chalets and
 * beneath the illuminated overhead light arches, keeping shop rear walls
 * (`z <= 17.6`) sealed and protected.
 */
export const NORTH_CHRISTMAS_ALLEY_CORRIDOR = {
  minX: -18.2,
  maxX: 18.6,
  minZ: 17.85,
  maxZ: 19.6,
} as const;

/** Opened South Boulevard district including the full Grand Cathedral Precinct. */
export const SOUTH_DISTRICT_BOUNDS = {
  minX: -18.2,
  maxX: 44.5,
  minZ: 19.6,
  maxZ: 69.5,
} as const;

/**
 * Solid AABB colliders `[minX, minZ, maxX, maxZ]` for the opened South
 * Boulevard, Cathedral Precinct perimeter walls/piers, St. Maple Cathedral,
 * courtyard fountain & gardens, remaining houses, poles, and trees.
 */
export const SOUTH_EXTENSION_OBSTACLES: readonly Aabb2D[] = [
  // Raised motorized gate housings on Middle South Avenue curbs (z = 16.32)
  [19.8, 16.05, 20.45, 16.6],
  [27.15, 16.05, 27.8, 16.6],

  // === Grand Cathedral Precinct Symmetric Perimeter Fence Walls & Gate Piers ===
  // North fence wall (continuous along z = 19.6)
  [-17.7, 19.3, 17.7, 19.92],
  // West fence wall (continuous along x = -17.4)
  [-17.72, 19.3, -17.08, 37.9],
  // East fence north wing (z = 19.6 -> East Grand Gate north pier at 25.6)
  [17.08, 19.3, 17.72, 25.98],
  // East fence south wing (East Grand Gate south pier at 31.6 -> z = 37.6)
  [17.08, 31.22, 17.72, 37.9],
  // South fence west wing (x = -17.4 -> South Gate west pier at -1.8)
  [-17.7, 37.28, -1.52, 37.92],
  // South fence east wing (South Gate east pier at +1.8 -> x = +17.4)
  [1.52, 37.28, 17.7, 37.92],

  // === St. Maple Grand European Gothic Cathedral Footprint ===
  // Twin Bell Towers & Main Nave & Apse (centered at z = 28.6)
  [-14.6, 24.5, 8.6, 32.7],
  // North & South Crossing Transept Wings (Latin Cross plan)
  [-6.8, 22.1, -1.6, 35.1],
  // Central Tiered Marble Courtyard Fountain in forecourt plaza
  [11.45, 27.05, 14.55, 30.15],
  // Ornamental entrance planters inside the East Grand Gate
  [15.05, 24.2, 16.25, 25.35],
  [15.05, 31.85, 16.25, 33.0],
  // Symmetrical formal rose-garden hedge planters flanking the forecourt
  [9.2, 20.6, 15.8, 23.0],
  [9.2, 34.2, 15.8, 36.6],
  // Outer East curbside festive limestone planters along Middle South Avenue
  [17.75, 21.32, 18.42, 22.28],
  [17.75, 23.92, 18.42, 24.88],
  [17.75, 32.32, 18.42, 33.28],
  [17.75, 34.92, 18.42, 35.88],
  // Outer South Gate festive stone planters along South Promenade
  [-3.52, 37.94, -2.28, 38.62],
  [2.28, 37.94, 3.52, 38.62],

  // === Remaining Roadside Hedges outside the Cathedral Precinct ===
  [29.45, 25.05, 32.15, 31.35],
  [15.45, 44.05, 18.15, 50.35],
  [29.45, 44.05, 32.15, 50.35],
  [15.45, 61.05, 18.15, 67.35],
  [29.45, 61.05, 32.15, 67.35],

  // === Remaining South Blocks Buildings (Row 1 East + Row 2 & Row 3) ===
  [31.85, 23.85, 43.35, 34.45],
  [-15.75, 39.85, -4.25, 50.45],
  [2.25, 39.85, 13.75, 50.45],
  [31.85, 39.85, 43.35, 50.45],
  [-15.75, 55.85, -3.55, 66.1],
  [1.6, 55.85, 14.4, 66.1],
  [31.2, 55.85, 44.0, 66.1],

  // === Streetlight & Utility Poles along Middle South Boulevard ===
  [19.55, 22.95, 19.95, 23.35],
  [27.65, 22.95, 28.05, 23.35],
  [28.6, 26.0, 29.0, 26.4],
  [28.6, 44.0, 29.0, 44.4],
  [19.55, 48.95, 19.95, 49.35],
  [27.65, 48.95, 28.05, 49.35],
  [19.55, 61.95, 19.95, 62.35],
  [27.7, 61.05, 28.95, 62.25],

  // === Remaining Tree Trunks outside the cleared Cathedral Precinct ===
  [30.05, 22.76, 30.85, 23.56],
  [30.05, 35.76, 30.85, 36.56],
  [16.75, 48.76, 17.55, 49.56],
  [30.05, 48.76, 30.85, 49.56],
  [16.75, 61.76, 17.55, 62.56],
  [30.05, 61.76, 30.85, 62.56],
  [14.3, 44.76, 15.1, 45.56],
  [14.3, 59.76, 15.1, 60.56],
];

const DEFAULT_RADIUS = 0.28;

export function inChurchPrecinct(x: number, z: number): boolean {
  return (
    x >= CHURCH_PRECINCT_BOUNDS.minX &&
    x <= CHURCH_PRECINCT_BOUNDS.maxX &&
    z >= CHURCH_PRECINCT_BOUNDS.minZ &&
    z <= CHURCH_PRECINCT_BOUNDS.maxZ
  );
}

/**
 * Excludes all `county.json` trees inside the cleared Cathedral Precinct AND
 * the overhanging northern border row at `z = 18.96` so the North Cathedral
 * Fence and twin spires sit completely crisp and unobstructed.
 */
export function isTreeInsideChurchPrecinct(x: number, z: number): boolean {
  return x >= -18.4 && x <= 18.4 && z >= 17.5 && z <= 38.2;
}

export function inSouthExtension(
  x: number,
  z: number,
  r = DEFAULT_RADIUS,
): boolean {
  const inCorridor =
    x >= SOUTH_GATE_CORRIDOR.minX + r &&
    x <= SOUTH_GATE_CORRIDOR.maxX - r &&
    z >= SOUTH_GATE_CORRIDOR.minZ &&
    z <= SOUTH_GATE_CORRIDOR.maxZ;
  if (inCorridor) return true;

  const inNorthAlley =
    x >= NORTH_CHRISTMAS_ALLEY_CORRIDOR.minX + r &&
    x <= NORTH_CHRISTMAS_ALLEY_CORRIDOR.maxX - r &&
    z >= NORTH_CHRISTMAS_ALLEY_CORRIDOR.minZ + r &&
    z <= NORTH_CHRISTMAS_ALLEY_CORRIDOR.maxZ;
  if (inNorthAlley) return true;

  return (
    x >= SOUTH_DISTRICT_BOUNDS.minX + r &&
    x <= SOUTH_DISTRICT_BOUNDS.maxX - r &&
    z >= SOUTH_DISTRICT_BOUNDS.minZ &&
    z <= SOUTH_DISTRICT_BOUNDS.maxZ - r
  );
}

export function southExtensionClear(
  x: number,
  z: number,
  r = DEFAULT_RADIUS,
): boolean {
  if (!inSouthExtension(x, z, r)) return false;
  return !SOUTH_EXTENSION_OBSTACLES.some(
    ([minX, minZ, maxX, maxZ]) =>
      x > minX - r && x < maxX + r && z > minZ - r && z < maxZ + r,
  );
}

export function isSouthGateBarrierTriangle(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
): boolean {
  const peakY = Math.max(y0, y1, y2);
  if (peakY <= SOUTH_GATE_BARRIER_BOX.minPeakY) return false;
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  return (
    cx >= SOUTH_GATE_BARRIER_BOX.minX &&
    cx <= SOUTH_GATE_BARRIER_BOX.maxX &&
    cz >= SOUTH_GATE_BARRIER_BOX.minZ &&
    cz <= SOUTH_GATE_BARRIER_BOX.maxZ
  );
}

export function isChurchLotHedgeTriangle(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
): boolean {
  const peakY = Math.max(y0, y1, y2);
  if (peakY <= 0.08 || peakY > 1.35) return false;
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  const onLotEdge = (cx >= -18.3 && cx <= -15.3) || (cx >= 15.3 && cx <= 18.3);
  return onLotEdge && cz >= 24.8 && cz <= 31.6;
}

export function isChurchLotPlaceholderBuildingTriangle(
  x0: number,
  _y0: number,
  z0: number,
  x1: number,
  _y1: number,
  z1: number,
  x2: number,
  _y2: number,
  z2: number,
): boolean {
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  return cx >= -17.5 && cx <= 17.5 && cz >= 18.0 && cz <= 38.0;
}

export function isSouthOverpassBridgeTriangle(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
): boolean {
  const peakY = Math.max(y0, y1, y2);
  if (peakY <= 0.15) return false;
  const minZ = Math.min(z0, z1, z2);
  const maxZ = Math.max(z0, z1, z2);
  if (maxZ - minZ > 6.0) return false;
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  return cx >= 13.0 && cx <= 34.6 && cz >= 31.0 && cz <= 37.0;
}

export function isSouthOverpassLanternTriangle(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
): boolean {
  const peakY = Math.max(y0, y1, y2);
  if (peakY <= 4.0) return false;
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  return cx >= 20.0 && cx <= 27.6 && cz >= 35.5 && cz <= 36.8;
}

function filterGeometryTriangles(
  source: BufferGeometry,
  shouldStrip: (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
  ) => boolean,
): BufferGeometry {
  const cloned = source.clone();
  const pos = cloned.getAttribute("position");
  const idx = cloned.getIndex();
  if (!pos || !idx) return cloned;

  const kept: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i);
    const b = idx.getX(i + 1);
    const c = idx.getX(i + 2);
    if (
      shouldStrip(
        pos.getX(a),
        pos.getY(a),
        pos.getZ(a),
        pos.getX(b),
        pos.getY(b),
        pos.getZ(b),
        pos.getX(c),
        pos.getY(c),
        pos.getZ(c),
      )
    ) {
      continue;
    }
    kept.push(a, b, c);
  }
  cloned.setIndex(kept);
  return cloned;
}

export function createOpenedExtensionsGeometry(
  source: BufferGeometry,
): BufferGeometry {
  return filterGeometryTriangles(
    source,
    (x0, y0, z0, x1, y1, z1, x2, y2, z2) =>
      isSouthGateBarrierTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isSouthOverpassBridgeTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isChurchLotHedgeTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2),
  );
}

export function createClearedLanternsGeometry(
  source: BufferGeometry,
): BufferGeometry {
  return filterGeometryTriangles(source, isSouthOverpassLanternTriangle);
}

export function createClearedSouthBlocksGeometry(
  source: BufferGeometry,
): BufferGeometry {
  return filterGeometryTriangles(
    source,
    isChurchLotPlaceholderBuildingTriangle,
  );
}
