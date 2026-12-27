import type { Aabb3D } from "./spatialTypes";

export const DEFAULT_SPATIAL_CELL_SIZE = 32;

export interface SpatialGridItem {
  id: string;
  aabb: Aabb3D;
  cells: string[];
}

export function cellCoord(value: number, cellSize: number): number {
  return Math.floor(value / cellSize);
}

export function cellKey(cx: number, cz: number): string {
  return `${cx}:${cz}`;
}

/**
 * Squared horizontal distance from point (px, pz) to the closest point on a 3D AABB's XZ footprint.
 * Returns 0 when the player is inside the AABB footprint.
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
  private readonly grid = new Map<string, Set<T>>();
  private readonly items = new Map<string, T>();

  constructor(cellSize = DEFAULT_SPATIAL_CELL_SIZE) {
    this.cellSize = cellSize;
  }

  insert(item: T): void {
    if (this.items.has(item.id)) {
      this.remove(item.id);
    }
    const minCx = cellCoord(item.aabb.minX, this.cellSize);
    const maxCx = cellCoord(item.aabb.maxX, this.cellSize);
    const minCz = cellCoord(item.aabb.minZ, this.cellSize);
    const maxCz = cellCoord(item.aabb.maxZ, this.cellSize);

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
   * Queries all unique objects intersecting cells within [player - radius, player + radius].
   * Multi-cell objects are deduplicated automatically via the caller-provided output Set.
   */
  queryRadius(
    playerX: number,
    playerZ: number,
    radius: number,
    out: Set<T>,
  ): Set<T> {
    out.clear();
    const minCx = cellCoord(playerX - radius, this.cellSize);
    const maxCx = cellCoord(playerX + radius, this.cellSize);
    const minCz = cellCoord(playerZ - radius, this.cellSize);
    const maxCz = cellCoord(playerZ + radius, this.cellSize);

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
