import { cellCoord } from "./WorldSpatialIndex";

export interface SpatialPlacement {
  x: number;

  z: number;
}

export interface SpatialPartition<T extends SpatialPlacement> {
  key: string;

  items: T[];
}

/** Groups immutable instance transforms by their world-space XZ cell. */
export function partitionSpatialInstances<T extends SpatialPlacement>(
  items: readonly T[],
  cellSize: number,
  originX = 0,
  originZ = 0,
): SpatialPartition<T>[] {
  if (!Number.isFinite(cellSize) || cellSize <= 0) {
    throw new RangeError("Spatial cell size must be positive and finite");
  }
  const partitions = new Map<string, SpatialPartition<T>>();
  for (const item of items) {
    if (!Number.isFinite(item.x) || !Number.isFinite(item.z)) {
      throw new RangeError("Instance coordinates must be finite");
    }
    const key = `${cellCoord(item.x - originX, cellSize)}:${cellCoord(item.z - originZ, cellSize)}`;
    let partition = partitions.get(key);
    if (!partition) {
      partition = { key, items: [] };
      partitions.set(key, partition);
    }
    partition.items.push(item);
  }
  return [...partitions.values()];
}
