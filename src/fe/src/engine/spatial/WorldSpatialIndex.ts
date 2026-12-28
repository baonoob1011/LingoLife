import type { Aabb3D } from "./spatialTypes";

export const DEFAULT_SPATIAL_CELL_SIZE = 32;

export interface SpatialGridItem {
  id: string;

  aabb: Aabb3D;

  cells: string[];
}

export function cellCoord(value: number, cellSize: number, origin = 0): number {
  return Math.floor((value - origin) / cellSize);
}

export function cellKey(cx: number, cz: number): string {
  return `${cx}:${cz}`;
}

/**
 * Computes a world-space AABB from a local box centered at (posX, posY, posZ)
 * with dimensions (width, height, depth), Y rotation (radians), and scale.
 * Exact for arbitrary Y rotations without allocating temporary Three.js objects.
 */
export function computeRotatedWorldAabb(
  posX: number,
  posY: number,
  posZ: number,
  halfWidth: number,
  height: number,
  halfDepth: number,
  rotY = 0,
  scaleX = 1,
  scaleY = 1,
  scaleZ = 1,
): Aabb3D {
  const hx = Math.abs(halfWidth * scaleX);
  const hz = Math.abs(halfDepth * scaleZ);
  const absCos = Math.abs(Math.cos(rotY));
  const absSin = Math.abs(Math.sin(rotY));
  const extX = hx * absCos + hz * absSin;
  const extZ = hx * absSin + hz * absCos;
  const sy = Math.abs(height * scaleY);
  return {
    minX: posX - extX,
    minY: posY,
    minZ: posZ - extZ,
    maxX: posX + extX,
    maxY: posY + sy,
    maxZ: posZ + extZ,
  };
}

/**
 * Squared horizontal distance from point (px, pz) to the closest point on a 3D AABB's XZ footprint.
 * Returns 0 when the point is inside the AABB footprint.
 */
export function distanceSqPointToAabbXZ(
  px: number,
  pz: number,
  aabb: Aabb3D,
): number {
  let dx = 0;
  if (px < aabb.minX) dx = aabb.minX - px;
  else if (px > aabb.maxX) dx = px - aabb.maxX;

  let dz = 0;
  if (pz < aabb.minZ) dz = aabb.minZ - pz;
  else if (pz > aabb.maxZ) dz = pz - aabb.maxZ;

  return dx * dx + dz * dz;
}

/**
 * Runtime-only RAM Spatial Hash Grid for static outdoor 3D world objects.
 * Never persisted to PostgreSQL and never synced to the backend.
 */
export class WorldSpatialIndex<T extends SpatialGridItem> {
  readonly cellSize: number;

  readonly originX: number;

  readonly originZ: number;

  private readonly grid = new Map<string, Set<T>>();

  private readonly items = new Map<string, T>();

  constructor(cellSize = DEFAULT_SPATIAL_CELL_SIZE, originX = 0, originZ = 0) {
    if (!Number.isFinite(cellSize) || cellSize <= 0) {
      throw new RangeError("Spatial cell size must be positive and finite");
    }
    this.cellSize = cellSize;
    this.originX = originX;
    this.originZ = originZ;
  }

  insert(item: T): void {
    if (this.items.has(item.id)) {
      this.remove(item.id);
    }
    const minCx = cellCoord(item.aabb.minX, this.cellSize, this.originX);
    const maxCx = cellCoord(item.aabb.maxX, this.cellSize, this.originX);
    const minCz = cellCoord(item.aabb.minZ, this.cellSize, this.originZ);
    const maxCz = cellCoord(item.aabb.maxZ, this.cellSize, this.originZ);

    item.cells.length = 0;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = cellKey(cx, cz);
        let bucket = this.grid.get(key);
        if (!bucket) {
          bucket = new Set<T>();
          this.grid.set(key, bucket);
        }
        bucket.add(item);
        item.cells.push(key);
      }
    }
    this.items.set(item.id, item);
  }

  remove(id: string): boolean {
    const item = this.items.get(id);
    if (!item) return false;
    for (let i = 0; i < item.cells.length; i++) {
      const key = item.cells[i];
      const bucket = this.grid.get(key);
      if (!bucket) continue;
      bucket.delete(item);
      if (bucket.size === 0) {
        this.grid.delete(key);
      }
    }
    item.cells.length = 0;
    this.items.delete(id);
    return true;
  }

  /**
   * Queries all unique objects intersecting cells within [minX..maxX] x [minZ..maxZ].
   * Multi-cell objects are deduplicated automatically via the caller-provided output Set.
   */
  queryAabbXZ(
    minX: number,
    minZ: number,
    maxX: number,
    maxZ: number,
    out: Set<T>,
  ): Set<T> {
    out.clear();
    const minCx = cellCoord(minX, this.cellSize, this.originX);
    const maxCx = cellCoord(maxX, this.cellSize, this.originX);
    const minCz = cellCoord(minZ, this.cellSize, this.originZ);
    const maxCz = cellCoord(maxZ, this.cellSize, this.originZ);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.grid.get(cellKey(cx, cz));
        if (!bucket) continue;
        for (const item of bucket) {
          out.add(item);
        }
      }
    }
    return out;
  }

  /**
   * Queries all unique objects intersecting cells within [centerX - radius, centerX + radius].
   * Multi-cell objects are deduplicated automatically via the caller-provided output Set.
   */
  queryRadius(
    centerX: number,
    centerZ: number,
    radius: number,
    out: Set<T>,
  ): Set<T> {
    return this.queryAabbXZ(
      centerX - radius,
      centerZ - radius,
      centerX + radius,
      centerZ + radius,
      out,
    );
  }

  /**
   * Queries the union of cells around two points (e.g. player and detached/orbiting camera)
   * into a single deduplicated output Set without intermediate allocations.
   */
  queryTwoRadii(
    ax: number,
    az: number,
    radiusA: number,
    bx: number,
    bz: number,
    radiusB: number,
    out: Set<T>,
  ): Set<T> {
    out.clear();
    const aMinCx = cellCoord(ax - radiusA, this.cellSize, this.originX);
    const aMaxCx = cellCoord(ax + radiusA, this.cellSize, this.originX);
    const aMinCz = cellCoord(az - radiusA, this.cellSize, this.originZ);
    const aMaxCz = cellCoord(az + radiusA, this.cellSize, this.originZ);

    for (let cx = aMinCx; cx <= aMaxCx; cx++) {
      for (let cz = aMinCz; cz <= aMaxCz; cz++) {
        const bucket = this.grid.get(cellKey(cx, cz));
        if (!bucket) continue;
        for (const item of bucket) {
          out.add(item);
        }
      }
    }

    const bMinCx = cellCoord(bx - radiusB, this.cellSize, this.originX);
    const bMaxCx = cellCoord(bx + radiusB, this.cellSize, this.originX);
    const bMinCz = cellCoord(bz - radiusB, this.cellSize, this.originZ);
    const bMaxCz = cellCoord(bz + radiusB, this.cellSize, this.originZ);

    for (let cx = bMinCx; cx <= bMaxCx; cx++) {
      for (let cz = bMinCz; cz <= bMaxCz; cz++) {
        if (cx >= aMinCx && cx <= aMaxCx && cz >= aMinCz && cz <= aMaxCz) {
          continue;
        }
        const bucket = this.grid.get(cellKey(cx, cz));
        if (!bucket) continue;
        for (const item of bucket) {
          out.add(item);
        }
      }
    }
    return out;
  }

  /**
   * Queries all objects in the single cell containing (x, z).
   */
  queryPoint(x: number, z: number, out: Set<T>): Set<T> {
    out.clear();
    const bucket = this.grid.get(
      cellKey(
        cellCoord(x, this.cellSize, this.originX),
        cellCoord(z, this.cellSize, this.originZ),
      ),
    );
    if (bucket) {
      for (const item of bucket) {
        out.add(item);
      }
    }
    return out;
  }

  get itemCount(): number {
    return this.items.size;
  }

  get cellCount(): number {
    return this.grid.size;
  }

  clear(): void {
    this.grid.clear();
    this.items.clear();
  }
}
