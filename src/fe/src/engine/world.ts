import map from "../../public/assets/3d/worlds/maple.json";
import { allowed, bounds } from "./city";
export const markers = map.markers;
export const chunks = map.chunks.filter(
  (c) => !c.assetPath.includes("/vehicles/"),
);
export const collision = map.collision;
export const spawn = markers.find(
  (m) => m.objectId === "SPAWN_PLAYER",
)!.position;
export const words = markers.filter((m) => m.englishName);
export const WORLD_CELL_STEP = 8;

export function quantizeWorldCell(x: number, z: number): string {
  const cellX = Math.round(x / WORLD_CELL_STEP) * WORLD_CELL_STEP;
  const cellZ = Math.round(z / WORLD_CELL_STEP) * WORLD_CELL_STEP;
  return `${cellX},${cellZ}`;
}

export function clear(x: number, z: number) {
  const r = 0.28;
  return (
    allowed(x, z, r) &&
    !collision.some(
      ([a, b, c, d]) => x > a - r && x < c + r && z > b - r && z < d + r,
    )
  );
}

export function nearby(x: number, z: number) {
  return (
    words.find((m) => Math.hypot(x - m.position[0], z - m.position[2]) < 2.1)
      ?.englishName ?? ""
  );
}

export function onMap(x: number, z: number) {
  return (
    x > bounds[0] + 0.28 &&
    x < bounds[2] - 0.28 &&
    z > bounds[1] + 0.28 &&
    z < bounds[3] - 0.28
  );
}
