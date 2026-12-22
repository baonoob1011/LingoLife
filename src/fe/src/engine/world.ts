import map from "../../public/assets/3d/worlds/maple.json";
export const markers = map.markers;
export const chunks = map.chunks.filter(
  (c) => !c.assetPath.includes("/vehicles/"),
);
// The original parked cars used 3.86 m by 1.65 m footprints.
export const collision = map.collision.filter(
  ([a, b, c, d]) =>
    Math.abs(c - a - 3.86) > 0.001 || Math.abs(d - b - 1.65) > 0.001,
);
export const spawn = markers.find(
  (m) => m.objectId === "SPAWN_PLAYER",
)!.position;
export const words = markers.filter((m) => m.englishName);
export function clear(x: number, z: number) {
  const r = 0.28;
  return (
    Math.abs(x) < 18.6 &&
    Math.abs(z) < 16 &&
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
