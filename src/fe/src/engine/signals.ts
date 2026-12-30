import { bounds, grid, isPerimeterCornerNode, nodes, type Point } from "./city";
import { onMap } from "./world";

// Edge junctions straddle the barrier. Only place masts on playable corners.
const offset = grid.radius + 0.3;
export const signalCorners = nodes
  .filter((n) => !isPerimeterCornerNode(n))
  .flatMap((n) =>
    [-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => ({
        x: n.x + sx * offset,
        z: n.z + sz * offset,
        sx,
        sz,
        vertical: sx === sz,
        yaw: sx === sz ? Math.atan2(0, sz) : Math.atan2(sx, 0),
      })),
    ),
  )
  .filter(({ x, z }) => onMap(x, z));

const green = 10,
  amber = 2,
  clearance = 1;
const half = green + amber + clearance;
const cycle = 2 * half;
export const stopLine = grid.crossing + 3.6;

// The direction is the travel axis, for both drivers and walkers.
// Reserve the last part of green for finishing the 9.52 m crossing.
const walkStart = 1;
const walkEnd = green - Math.ceil((2 * grid.crossing) / 2);
function phase(second: number) {
  const color: "green" | "amber" | "red" =
    second < green ? "green" : second < green + amber ? "amber" : "red";
  const walk = second >= walkStart && second < walkEnd;
  return {
    color,
    seconds:
      (color === "green" ? green : color === "amber" ? green + amber : cycle) -
      second,
    walk,
    walkSeconds:
      (walk ? walkEnd : second < walkStart ? walkStart : cycle + walkStart) -
      second,
  };
}
const phases = Array.from({ length: cycle }, (_, i) => phase(i));
export function signalAt(time: number, vertical = false) {
  return phases[(Math.floor(time) + (vertical ? half : 0)) % cycle];
}
export const redAt = (time: number, vertical = false) =>
  signalAt(time, vertical).color !== "green";

// Only gate entry from the curb. Never lock somebody already in the road.
export function canStep(from: Point, x: number, z: number, time: number) {
  const vertical = from.z !== z;
  if (signalAt(time, vertical).walk) return true;
  for (const n of nodes) {
    if (isPerimeterCornerNode(n)) continue;
    // Never gate pedestrians walking on the outer East/West sidewalks past the
    // end of East-West roads (e.g. Jardin Royal Park gates on East Avenue).
    if (
      vertical &&
      (x > bounds[2] + grid.radius || x < bounds[0] - grid.radius)
    ) {
      continue;
    }
    const along = vertical ? n.z : n.x;
    const across = Math.abs(vertical ? x - n.x : z - n.z);
    if (Math.abs(across - grid.crossing) > 1.25) continue;
    const start = Math.abs((vertical ? from.z : from.x) - along);
    const end = Math.abs((vertical ? z : x) - along);
    if (start >= grid.radius && end < grid.radius) return false;
  }
  return true;
}
