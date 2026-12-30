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
 * Exact bounding volume of the West Avenue south road barrier in
 * `County.glb` (`Extensions` mesh) at `x ≈ -23.8, z ≈ 16.165`.
 */
export const WEST_SOUTH_GATE_BARRIER_BOX = {
  minX: -27.6,
  maxX: -20.0,
  minZ: 15.9,
  maxZ: 16.65,
  minPeakY: 0.08,
} as const;

/** Centerline Z coordinate of the new 2-way South Cathedral Road connecting West & Middle South Avenues. */
export const SOUTH_CATHEDRAL_ROAD_Z = 43.4;

/** Centerline Z coordinate of the new 2-way North Park Perimeter Road north of Jardin Royal Park. */
export const PARK_NORTH_ROAD_Z = -46.2;

/** Centerline Z coordinate of the new 2-way South Park Perimeter Road south of Jardin Royal Park. */
export const PARK_SOUTH_ROAD_Z = 13.8;

/** Centerline X coordinate of the new 2-way East Park Perimeter Road east of Jardin Royal Park. */
export const PARK_EAST_ROAD_X = 118.4;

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

/**
 * Local-space geometry frame of Jardin Royal Park (`34.8m × 48.4m`) used by
 * `EuropeanRoyalPark.tsx` and `EuropeanParkLake.tsx`. The entire park group is
 * positioned in world space by `EUROPEAN_PARK_OFFSET`.
 */
export const EUROPEAN_PARK_LOCAL_BOUNDS = {
  minX: 30.2,
  maxX: 65.0,
  minZ: 19.6,
  maxZ: 68.0,
  centerX: 47.6,
  centerZ: 28.6,
  southGardenZ: 44.8,
  orangerieZ: 63.4,
  westGateMinZ: 25.6,
  westGateMaxZ: 31.6,
  westSouthGateMinZ: 42.6,
  westSouthGateMaxZ: 47.0,
  westSouth2GateMinZ: 57.4,
  westSouth2GateMaxZ: 61.6,
  eastGateMinZ: 26.4,
  eastGateMaxZ: 30.8,
  eastSouthGateMinZ: 42.6,
  eastSouthGateMaxZ: 47.0,
  eastSouth2GateMinZ: 57.4,
  eastSouth2GateMaxZ: 61.6,
  southGateMinX: 45.4,
  southGateMaxX: 49.8,
  lakeRx: 8.55,
  lakeRz: 5.15,
  bridgeHalfWidth: 1.28,
  bridgeHalfSpan: 6.25,
  bridgePeakY: 1.28,
} as const;

/**
 * World-space translation placing Jardin Royal Park immediately east of East
 * Avenue (`x = 71.4`, sidewalk edge `x = 77.8`), replacing the three East-side
 * residential blocks opposite Union Bank, Info Center, Bus Station & Gas Station.
 */
export const EUROPEAN_PARK_OFFSET = {
  x: 47.6,
  z: -60.0,
} as const;

/**
 * Grand Expanded European Royal Park, Swan Lake, Versailles Botanical Gardens
 * & Crystal Orangerie Conservatory (`Jardin Royal`, `34.8m × 48.4m`,
 * `x ∈ [77.8, 112.6], z ∈ [-40.4, 8.0]`) located immediately east of East Avenue.
 *
 * - North Zone (`z = -40.4..-22.8`): Grand Swan Lake, Lotus Fountain, Venetian
 *   Marble Footbridge, East Lakeside Belvedere Rotunda & Versailles Parterres
 *   (West Grand Gate aligned with the Downtown road near Union Bank).
 * - Middle Zone (`z = -22.8..-7.2`): Sunken Versailles Rose Garden, Circular
 *   Reflection Fountain, West Rose Colonnade Pergola & East Blossom Bistro Lawn.
 * - South Zone (`z = -7.2..8.0`): Grand Versailles Crystal Orangerie Glass
 *   Conservatory Pavilion, Oak Arboretum & Sunlit Sculptural Meadows
 *   (West South Gate aligned with the Business road near Bus & Gas Station).
 */
export const EUROPEAN_PARK_BOUNDS = {
  minX: EUROPEAN_PARK_LOCAL_BOUNDS.minX + EUROPEAN_PARK_OFFSET.x,
  maxX: EUROPEAN_PARK_LOCAL_BOUNDS.maxX + EUROPEAN_PARK_OFFSET.x,
  minZ: EUROPEAN_PARK_LOCAL_BOUNDS.minZ + EUROPEAN_PARK_OFFSET.z,
  maxZ: EUROPEAN_PARK_LOCAL_BOUNDS.maxZ + EUROPEAN_PARK_OFFSET.z,
  centerX: EUROPEAN_PARK_LOCAL_BOUNDS.centerX + EUROPEAN_PARK_OFFSET.x,
  centerZ: EUROPEAN_PARK_LOCAL_BOUNDS.centerZ + EUROPEAN_PARK_OFFSET.z,
  southGardenZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.southGardenZ + EUROPEAN_PARK_OFFSET.z,
  orangerieZ: EUROPEAN_PARK_LOCAL_BOUNDS.orangerieZ + EUROPEAN_PARK_OFFSET.z,
  westGateMinZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.westGateMinZ + EUROPEAN_PARK_OFFSET.z,
  westGateMaxZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.westGateMaxZ + EUROPEAN_PARK_OFFSET.z,
  westSouthGateMinZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.westSouthGateMinZ + EUROPEAN_PARK_OFFSET.z,
  westSouthGateMaxZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.westSouthGateMaxZ + EUROPEAN_PARK_OFFSET.z,
  westSouth2GateMinZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.westSouth2GateMinZ + EUROPEAN_PARK_OFFSET.z,
  westSouth2GateMaxZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.westSouth2GateMaxZ + EUROPEAN_PARK_OFFSET.z,
  eastGateMinZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.eastGateMinZ + EUROPEAN_PARK_OFFSET.z,
  eastGateMaxZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.eastGateMaxZ + EUROPEAN_PARK_OFFSET.z,
  eastSouthGateMinZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.eastSouthGateMinZ + EUROPEAN_PARK_OFFSET.z,
  eastSouthGateMaxZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.eastSouthGateMaxZ + EUROPEAN_PARK_OFFSET.z,
  eastSouth2GateMinZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.eastSouth2GateMinZ + EUROPEAN_PARK_OFFSET.z,
  eastSouth2GateMaxZ:
    EUROPEAN_PARK_LOCAL_BOUNDS.eastSouth2GateMaxZ + EUROPEAN_PARK_OFFSET.z,
  southGateMinX:
    EUROPEAN_PARK_LOCAL_BOUNDS.southGateMinX + EUROPEAN_PARK_OFFSET.x,
  southGateMaxX:
    EUROPEAN_PARK_LOCAL_BOUNDS.southGateMaxX + EUROPEAN_PARK_OFFSET.x,
  lakeRx: EUROPEAN_PARK_LOCAL_BOUNDS.lakeRx,
  lakeRz: EUROPEAN_PARK_LOCAL_BOUNDS.lakeRz,
  bridgeHalfWidth: EUROPEAN_PARK_LOCAL_BOUNDS.bridgeHalfWidth,
  bridgeHalfSpan: EUROPEAN_PARK_LOCAL_BOUNDS.bridgeHalfSpan,
  bridgePeakY: EUROPEAN_PARK_LOCAL_BOUNDS.bridgePeakY,
} as const;

/** Opened East Park District covering East Avenue, Jardin Royal Park, and its full 2-way perimeter road loop. */
export const EAST_PARK_DISTRICT_BOUNDS = {
  minX: 68.0,
  maxX: 124.2,
  minZ: -52.0,
  maxZ: 19.6,
} as const;

/** Gateway corridor bridging `z = 15.5..19.6` cleanly between Taxi Stand and Medical Clinic. */
export const SOUTH_GATE_CORRIDOR = {
  minX: 17.85,
  maxX: 29.3,
  minZ: 15.5,
  maxZ: 19.6,
} as const;

/** West Avenue South gateway corridor bridging `z = 15.5..19.6` past the West Avenue gate. */
export const WEST_SOUTH_GATE_CORRIDOR = {
  minX: -29.3,
  maxX: -17.85,
  minZ: 15.5,
  maxZ: 19.6,
} as const;

/** Opened West Avenue two-way carriageway (`x ∈ [-28.8, -19.5], z ∈ [-48.2, 19.6]`). */
export const WEST_AVENUE_CORRIDOR = {
  minX: -28.8,
  maxX: -19.5,
  minZ: -48.2,
  maxZ: 19.6,
} as const;

/**
 * Walkable cobblestone promenade lane along the North Cathedral Christmas
 * Market Walk (`z = 17.85..19.6`) right in front of the market chalets and
 * beneath the illuminated overhead light arches, keeping shop rear walls
 * (`z <= 17.6`) sealed and protected.
 */
export const NORTH_CHRISTMAS_ALLEY_CORRIDOR = {
  minX: -19.2,
  maxX: 19.2,
  minZ: 17.65,
  maxZ: 19.6,
} as const;

/** Opened South Boulevard district covering St. Maple Cathedral Precinct and its full 2-way perimeter road loop. */
export const SOUTH_DISTRICT_BOUNDS = {
  minX: -29.1,
  maxX: 29.1,
  minZ: 19.6,
  maxZ: 49.2,
} as const;

function shiftParkAabb(
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
): Aabb2D {
  return [
    minX + EUROPEAN_PARK_OFFSET.x,
    minZ + EUROPEAN_PARK_OFFSET.z,
    maxX + EUROPEAN_PARK_OFFSET.x,
    maxZ + EUROPEAN_PARK_OFFSET.z,
  ];
}

/**
 * Solid AABB colliders `[minX, minZ, maxX, maxZ]` for the opened South
 * Boulevard, Cathedral Precinct perimeter walls/piers, St. Maple Cathedral,
 * courtyard fountain & gardens, remaining houses, poles, and trees.
 */
export const SOUTH_EXTENSION_OBSTACLES: readonly Aabb2D[] = [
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

  // === Jardin Royal · Full 3-Row Grand European Park Balustrades & Landmarks (East District) ===
  // North park garden hedge wall
  shiftParkAabb(29.9, 19.3, 65.3, 19.9),
  // West balustrade with 3 open gates facing East Avenue
  shiftParkAabb(29.9, 19.3, 30.52, 25.88),
  shiftParkAabb(29.9, 31.32, 30.52, 42.85),
  shiftParkAabb(29.9, 46.75, 30.52, 57.65),
  shiftParkAabb(29.9, 61.35, 30.52, 68.3),
  // Continuous East balustrade sealing off empty ground east of the park
  shiftParkAabb(64.68, 19.3, 65.3, 68.3),
  // South balustrade enclosing the Crystal Orangerie rear garden
  shiftParkAabb(29.9, 67.7, 65.3, 68.3),
  // 4 North Zone Formal Versailles Flower Parterre Beds flanking the Swan Lake
  shiftParkAabb(32.0, 20.7, 37.2, 23.3),
  shiftParkAabb(32.0, 33.9, 37.2, 36.5),
  shiftParkAabb(57.8, 20.7, 63.0, 23.3),
  shiftParkAabb(57.8, 33.9, 63.0, 36.5),
  // Middle Zone Centerpiece Versailles Circular Reflection Fountain Basin
  shiftParkAabb(45.35, 42.55, 49.85, 47.05),
  // 4 Middle Zone Sunken Formal Rose Garden Parterres surrounding the Reflection Fountain
  shiftParkAabb(40.4, 39.2, 44.6, 42.2),
  shiftParkAabb(50.6, 39.2, 54.8, 42.2),
  shiftParkAabb(40.4, 47.4, 44.6, 50.4),
  shiftParkAabb(50.6, 47.4, 54.8, 50.4),
  // West Rose Colonnade Marble Column Curbs
  shiftParkAabb(32.2, 42.98, 39.0, 43.52),
  shiftParkAabb(32.2, 46.08, 39.0, 46.62),
  // Repositioned Parisian Blossom Café Bistro Tables
  shiftParkAabb(59.1, 40.4, 60.1, 41.4),
  shiftParkAabb(59.1, 48.2, 60.1, 49.2),
  // Iconic Parisian Wallace Drinking Fountain near Lakeside Crossing
  shiftParkAabb(39.0, 36.4, 39.8, 37.2),
  // South Zone Grand Versailles Crystal Orangerie Glass Conservatory Pavilion
  shiftParkAabb(39.7, 60.1, 55.5, 66.9),
  // South Zone West & East Sculptural Marble Obelisk Plinths
  shiftParkAabb(34.4, 54.6, 36.0, 56.2),
  shiftParkAabb(59.2, 54.6, 60.8, 56.2),

  // === Closed Perimeter Fences sealing off unused South & East/West residential houses ===
  // East curb fence opposite St. Maple Cathedral (x = 29.2, z = 16.5..48.5)
  [28.9, 16.5, 29.5, 48.5],
  // Continuous straight West outer barrier fence along entire West Avenue (x = -29.2, z = -48.5..48.5)
  [-29.5, -48.5, -28.8, 48.5],
  // Closed road barrier across Middle South Avenue south of the Cathedral loop (z = 48.2)
  [18.0, 48.0, 29.5, 48.5],
  // Closed road barrier across West Avenue south of the Cathedral loop (z = 48.2)
  [-29.5, 48.0, -18.0, 48.5],
  // Low south perimeter fence along south sidewalk of South Cathedral Road (z = 49.2)
  [-29.5, 48.95, 29.5, 49.45],

  // === Outer Perimeter Fences bounding the 2-way Jardin Royal Park Loop Road ===
  // North outer fence along North Park Road sidewalk (z = -52.0, x = 68.0..124.2)
  [67.8, -52.25, 124.45, -51.75],
  // South outer fence along South Park Road sidewalk (z = 19.6, x = 68.0..124.2)
  [67.8, 19.35, 124.45, 19.85],
  // East outer fence along East Park Road sidewalk (x = 124.2, z = -52.0..19.6)
  [123.95, -52.25, 124.45, 19.85],

  // === Remaining Roadside Hedges outside Cathedral & Expanded European Park ===
  [15.45, 61.05, 18.15, 67.35],

  // === Remaining South Blocks Buildings (Row 3 West only; Row 2 cleared for South Cathedral Road) ===
  [-15.75, 55.85, -3.55, 66.1],
  [1.6, 55.85, 14.4, 66.1],

  // === Streetlight Poles along Middle South Boulevard (brown utility poles in front of Park gates removed!) ===
  [19.55, 22.95, 19.95, 23.35],
  [27.65, 22.95, 28.05, 23.35],
  [19.55, 48.95, 19.95, 49.35],
  [27.65, 48.95, 28.05, 49.35],
  [19.55, 61.95, 19.95, 62.35],
  [27.65, 61.95, 28.05, 62.35],

  // === Remaining Tree Trunks outside Cathedral Precinct, South Cathedral Road & Expanded European Park ===
  [16.75, 61.76, 17.55, 62.56],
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

export function inEuropeanPark(x: number, z: number): boolean {
  return (
    x >= EUROPEAN_PARK_BOUNDS.minX &&
    x <= EUROPEAN_PARK_BOUNDS.maxX &&
    z >= EUROPEAN_PARK_BOUNDS.minZ &&
    z <= EUROPEAN_PARK_BOUNDS.maxZ
  );
}

/**
 * Smooth vertical elevation of the arched Venetian marble footbridge spanning
 * North-to-South across the Swan Lake (`x = 47.6`, `z = 23.0..34.2`). Returns
 * `0` everywhere outside the bridge deck.
 */
export function europeanParkBridgeY(x: number, z: number): number {
  const { centerX, centerZ, bridgeHalfWidth, bridgeHalfSpan, bridgePeakY } =
    EUROPEAN_PARK_BOUNDS;
  if (Math.abs(x - centerX) > bridgeHalfWidth + 0.14) return 0;
  const dz = Math.abs(z - centerZ);
  if (dz >= bridgeHalfSpan) return 0;
  const u = dz / bridgeHalfSpan;
  return bridgePeakY * Math.pow(Math.cos((u * Math.PI) / 2), 0.78);
}

/**
 * Returns `true` when `(x, z)` falls inside the Swan Lake water basin OUTSIDE
 * the safe walkable marble footbridge corridor (`x ∈ [46.52, 48.68]`).
 */
export function isBlockedBySwanLake(
  x: number,
  z: number,
  r = DEFAULT_RADIUS,
): boolean {
  const { centerX, centerZ, lakeRx, lakeRz, bridgeHalfWidth } =
    EUROPEAN_PARK_BOUNDS;
  const dx = x - centerX;
  const dz = z - centerZ;
  const nx = dx / (lakeRx + 0.42 + r);
  const nz = dz / (lakeRz + 0.42 + r);
  if (nx * nx + nz * nz >= 1) return false;
  // Walkable arched marble footbridge corridor safely crosses right over the lake
  return Math.abs(dx) > bridgeHalfWidth - r;
}

/**
 * Excludes all `county.json` trees inside the cleared Cathedral Precinct,
 * the overhanging northern border row at `z = 18.96`, and the South Cathedral
 * Loop Road corridor (`z ∈ [38.0, 51.0]`).
 */
export function isTreeInsideChurchPrecinct(x: number, z: number): boolean {
  return x >= -28.5 && x <= 28.5 && z >= 17.5 && z <= 51.0;
}

/**
 * Excludes all blocky placeholder `county.json` trees inside the East District
 * footprint of Jardin Royal Park and its 2-way perimeter road loop
 * (`x ∈ [76.5, 126.0], z ∈ [-53.0, 21.0]`).
 */
export function isTreeInsideEuropeanPark(x: number, z: number): boolean {
  return x >= 76.5 && x <= 126.0 && z >= -53.0 && z <= 21.0;
}

/**
 * Excludes blocky placeholder `county.json` trees inside the perimeter
 * backdrop townhouse rows (`East Park` outer row and `South Cathedral` flanks)
 * so trees never poke through building walls or roofs.
 */
export function isTreeInsidePerimeterBuildings(x: number, z: number): boolean {
  const inEastParkBackdrop =
    x >= 124.5 && x <= 152.0 && z >= -64.0 && z <= 36.0;
  const inSouthCathedralFlanks =
    z >= 52.0 &&
    z <= 76.0 &&
    ((x >= -29.0 && x <= -16.5) ||
      (x >= 16.0 && x <= 29.0) ||
      (x >= -10.0 && x <= 8.5 && z >= 64.5));
  return inEastParkBackdrop || inSouthCathedralFlanks;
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

  const inWestCorridor =
    x >= WEST_SOUTH_GATE_CORRIDOR.minX + r &&
    x <= WEST_SOUTH_GATE_CORRIDOR.maxX - r &&
    z >= WEST_SOUTH_GATE_CORRIDOR.minZ &&
    z <= WEST_SOUTH_GATE_CORRIDOR.maxZ;
  if (inWestCorridor) return true;

  const inWestAvenue =
    x >= WEST_AVENUE_CORRIDOR.minX + r &&
    x <= WEST_AVENUE_CORRIDOR.maxX - r &&
    z >= WEST_AVENUE_CORRIDOR.minZ + r &&
    z <= WEST_AVENUE_CORRIDOR.maxZ;
  if (inWestAvenue) return true;

  const inNorthAlley =
    x >= NORTH_CHRISTMAS_ALLEY_CORRIDOR.minX + r &&
    x <= NORTH_CHRISTMAS_ALLEY_CORRIDOR.maxX - r &&
    z >= NORTH_CHRISTMAS_ALLEY_CORRIDOR.minZ + r &&
    z <= NORTH_CHRISTMAS_ALLEY_CORRIDOR.maxZ;
  if (inNorthAlley) return true;

  const inEastParkDistrict =
    x >= EAST_PARK_DISTRICT_BOUNDS.minX + r &&
    x <= EAST_PARK_DISTRICT_BOUNDS.maxX - r &&
    z >= EAST_PARK_DISTRICT_BOUNDS.minZ + r &&
    z <= EAST_PARK_DISTRICT_BOUNDS.maxZ - r;
  if (inEastParkDistrict) return true;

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
  if (isBlockedBySwanLake(x, z, r)) return false;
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

export function isWestSouthGateBarrierTriangle(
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
  if (peakY <= WEST_SOUTH_GATE_BARRIER_BOX.minPeakY) return false;
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  return (
    cx >= WEST_SOUTH_GATE_BARRIER_BOX.minX &&
    cx <= WEST_SOUTH_GATE_BARRIER_BOX.maxX &&
    cz >= WEST_SOUTH_GATE_BARRIER_BOX.minZ &&
    cz <= WEST_SOUTH_GATE_BARRIER_BOX.maxZ
  );
}

/**
 * Strips the longitudinal center guardrail running down West Avenue
 * (`x ≈ -23.8`, `z ∈ [-48.3, 16.0]`) so West Avenue operates as an unobstructed
 * two-way road connecting Maple Street with the Cathedral South Loop.
 */
export function isWestAvenueBarrierTriangle(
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
  if (peakY <= 0.08) return false;
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  return cx >= -24.3 && cx <= -23.3 && cz >= -48.3 && cz <= 16.0;
}

/**
 * Strips the continuous inner sidewalks (`x ∈ [±18.4, ±20.4]`), inner kerbs,
 * and continuous double yellow lines (`x ≈ ±23.8`) from `County.glb` along
 * West & Middle South Avenues (`z ∈ [16.17, 70.17]`) so `SouthCathedralLoopRoad`
 * can render clean 3-way T-junction breaks at `z ∈ [40.0, 46.8]`.
 */
export function isSouthLoopAvenueStripTriangle(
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
  const maxY = Math.max(y0, y1, y2);
  if (maxY > 0.05) return false;
  const minZ = Math.min(z0, z1, z2);
  const maxZ = Math.max(z0, z1, z2);
  if (minZ < 16.0 || maxZ > 70.5) return false;
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const isWestInnerSidewalk = minX >= -20.45 && maxX <= -18.35;
  const isEastInnerSidewalk = minX >= 18.35 && maxX <= 20.45;
  const isWestYellowLine = minX >= -24.0 && maxX <= -23.6;
  const isEastYellowLine = minX >= 23.6 && maxX <= 24.0;
  return (
    isWestInnerSidewalk ||
    isEastInnerSidewalk ||
    isWestYellowLine ||
    isEastYellowLine
  );
}

/**
 * Strips roadside hedges and poles inside the South Cathedral Road corridor
 * (`x ∈ [-19.2, 19.2], z ∈ [38.5, 50.5]`) while preserving the ground plane
 * and keeping the West/Middle South Avenue streetlamp poles at `x ≈ ±20`.
 */
export function isSouthCathedralRoadPropTriangle(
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
  if (peakY <= 0.08) return false;
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  return cx >= -19.2 && cx <= 19.2 && cz >= 38.5 && cz <= 50.5;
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

/**
 * Strips the longitudinal center guardrail running down the middle of East
 * Avenue (`x ≈ 71.4`, `z ∈ [-48.3, 16.0]`) AND the north (`z ≈ -48.55`) and
 * south (`z ≈ 16.25`) end roadblocks so East Avenue connects cleanly into the
 * 2-way Jardin Royal Park perimeter road loop.
 */
export function isEastAvenueBarrierTriangle(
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
  if (peakY <= 0.08) return false;
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  const isCenterGuardrail =
    cx >= 71.1 && cx <= 71.9 && cz >= -48.3 && cz <= 16.0;
  const isNorthRoadblock =
    cx >= 67.5 && cx <= 75.2 && cz >= -49.2 && cz <= -46.8;
  const isSouthRoadblock = cx >= 67.5 && cx <= 75.2 && cz >= 14.5 && cz <= 16.8;
  return isCenterGuardrail || isNorthRoadblock || isSouthRoadblock;
}

/**
 * Strips the old `County.glb` road/sidewalk/kerb/yellow-line flat strips
 * (`y <= 0.05`) that collide with the new 2-way Jardin Royal Park loop:
 * 1. Continuous East Avenue east sidewalk & kerb (`x ∈ [74.75, 76.85], z ∈ [-48.6, 16.3]`)
 * 2. Old E-W cross-roads (`z ∈ [-38.0, -26.5]` and `z ∈ [-5.6, 5.6]`, `x ∈ [74.7, 126.0]`)
 *    that cut across Jardin Royal Park and East Park Perimeter Road
 * 3. Old N-S outer road & yellow line (`x ∈ [125.0, 133.0]`) behind the East fence
 */
export function isEastParkLoopSidewalkStripTriangle(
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
  const maxY = Math.max(y0, y1, y2);
  if (maxY > 0.05) return false;
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minZ = Math.min(z0, z1, z2);
  const maxZ = Math.max(z0, z1, z2);

  const isEastAveSidewalk =
    minX >= 74.75 && maxX <= 76.85 && minZ >= -48.6 && maxZ <= 16.3;
  const isOldParkCrossRoad =
    minX >= 74.7 &&
    maxX <= 126.0 &&
    ((minZ >= -38.0 && maxZ <= -26.5) || (minZ >= -5.6 && maxZ <= 5.6));
  const isOldOuterEastRoad = minX >= 125.0 && maxX <= 133.0;
  return isEastAveSidewalk || isOldParkCrossRoad || isOldOuterEastRoad;
}

/**
 * Strips above-ground `Extensions` props (East overpass bridge, old roadside
 * hedges, utility poles, overhead wires, and streetlamp posts) inside Jardin
 * Royal Park and its 2-way perimeter road loop (`x ∈ [76.5, 126.0], z ∈ [-53.0, 21.0]`)
 * while preserving the ground plane (`y <= 0.08`).
 */
export function isEastParkExtensionPropTriangle(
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
  if (peakY <= 0.08) return false;
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  return cx >= 76.5 && cx <= 126.0 && cz >= -53.0 && cz <= 21.0;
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
  return cx >= -17.5 && cx <= 17.5 && cz >= 18.0 && cz <= 51.5;
}

/**
 * Strips the brown-roofed residential placeholder houses in `East blocks`
 * (`x ∈ [76.5, 126.0], z ∈ [-53.0, 21.0]`) where Jardin Royal Park and its
 * 2-way perimeter road loop now sit.
 */
export function isEastParkPlaceholderBuildingTriangle(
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
  return cx >= 76.5 && cx <= 126.0 && cz >= -53.0 && cz <= 21.0;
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

/** Strips floating streetlamp bulbs in `Lanterns` inside Jardin Royal Park and its 2-way perimeter road loop. */
export function isEastParkLanternTriangle(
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
  if (peakY <= 0.08) return false;
  const cx = (x0 + x1 + x2) / 3;
  const cz = (z0 + z1 + z2) / 3;
  return cx >= 76.5 && cx <= 126.0 && cz >= -53.0 && cz <= 21.0;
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

/**
 * Trims the long south-border hedge/planter walls (`z ∈ [16.15, 16.52]`) in
 * `Extensions` so they stop flush with the building walls instead of blocking
 * the sidewalks on both sides of Middle South Avenue, West Avenue, and East Avenue.
 */
function trimSouthBorderSidewalkHedges(geometry: BufferGeometry): void {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  if (!pos || !idx) return;

  for (let i = 0; i < idx.count; i += 3) {
    const ia = idx.getX(i);
    const ib = idx.getX(i + 1);
    const ic = idx.getX(i + 2);
    const x0 = pos.getX(ia);
    const y0 = pos.getY(ia);
    const z0 = pos.getZ(ia);
    const x1 = pos.getX(ib);
    const y1 = pos.getY(ib);
    const z1 = pos.getZ(ib);
    const x2 = pos.getX(ic);
    const y2 = pos.getY(ic);
    const z2 = pos.getZ(ic);

    const peakY = Math.max(y0, y1, y2);
    if (peakY <= 0.08 || peakY > 1.1) continue;
    const minZ = Math.min(z0, z1, z2);
    const maxZ = Math.max(z0, z1, z2);
    if (minZ < 16.15 || maxZ > 16.52) continue;

    const minX = Math.min(x0, x1, x2);
    const maxX = Math.max(x0, x1, x2);

    // West border hedge (-20.4..+20.4, including end caps) -> clamp to building footprint [-17.2, +17.2]
    if (minX >= -20.5 && maxX <= 20.5) {
      for (const v of [ia, ib, ic]) {
        const vx = pos.getX(v);
        if (vx > 17.2) pos.setX(v, 17.2);
        else if (vx < -17.2) pos.setX(v, -17.2);
      }
      continue;
    }

    // East border hedge (27.2..68.0, including end caps) -> clamp to building footprint [29.6, 65.2]
    if (minX >= 27.0 && maxX <= 68.2) {
      for (const v of [ia, ib, ic]) {
        const vx = pos.getX(v);
        if (vx < 29.6) pos.setX(v, 29.6);
        else if (vx > 65.2) pos.setX(v, 65.2);
      }
    }
  }
  pos.needsUpdate = true;
}

export function createOpenedExtensionsGeometry(
  source: BufferGeometry,
): BufferGeometry {
  const filtered = filterGeometryTriangles(
    source,
    (x0, y0, z0, x1, y1, z1, x2, y2, z2) =>
      isSouthGateBarrierTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isWestSouthGateBarrierTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isWestAvenueBarrierTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isSouthLoopAvenueStripTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isSouthCathedralRoadPropTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isSouthOverpassBridgeTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isChurchLotHedgeTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isEastAvenueBarrierTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isEastParkLoopSidewalkStripTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isEastParkExtensionPropTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2),
  );
  trimSouthBorderSidewalkHedges(filtered);
  return filtered;
}

export function createClearedLanternsGeometry(
  source: BufferGeometry,
): BufferGeometry {
  return filterGeometryTriangles(
    source,
    (x0, y0, z0, x1, y1, z1, x2, y2, z2) =>
      isSouthOverpassLanternTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2) ||
      isEastParkLanternTriangle(x0, y0, z0, x1, y1, z1, x2, y2, z2),
  );
}

export function createClearedSouthBlocksGeometry(
  source: BufferGeometry,
): BufferGeometry {
  return filterGeometryTriangles(
    source,
    isChurchLotPlaceholderBuildingTriangle,
  );
}

export function createClearedEastBlocksGeometry(
  source: BufferGeometry,
): BufferGeometry {
  return filterGeometryTriangles(source, isEastParkPlaceholderBuildingTriangle);
}
