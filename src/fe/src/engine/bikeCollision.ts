import type { Point } from "./city";
import { isVf3PassengerCar } from "./vf3Brand";

export type RoadBody = Point & { yaw: number; kind?: string };
// Conservative half-extents in metres from the vehicle GLBs, including mirrors.
const scooter = { length: 0.96, width: 0.39 };
const bus = { length: 2.89, width: 1.2 };
const compact = { length: 1.65, width: 0.97 };
const car = { length: 2.19, width: 1.02 };
const padding = 0.06;
function bounds(kind?: string) {
  if (!kind || kind === "bicycle") return scooter;
  if (kind === "bus") return bus;
  return isVf3PassengerCar(kind) ? compact : car;
}

// Separating axis test on both local bases. Fixed physics steps are <= 25 ms.
export function intersectsBike(a: RoadBody, b: RoadBody) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const first = bounds(a.kind),
    second = bounds(b.kind);
  const reach =
    first.length + first.width + second.length + second.width + padding;
  if (Math.abs(dx) > reach || Math.abs(dz) > reach) return false;
  const c = Math.abs(Math.cos(a.yaw - b.yaw)),
    s = Math.abs(Math.sin(a.yaw - b.yaw));
  const ax = Math.cos(a.yaw),
    az = Math.sin(a.yaw),
    bx = Math.cos(b.yaw),
    bz = Math.sin(b.yaw);
  return (
    Math.abs(dx * ax - dz * az) <
      first.length + c * second.length + s * second.width + padding &&
    Math.abs(dx * az + dz * ax) <
      first.width + s * second.length + c * second.width + padding &&
    Math.abs(dx * bx - dz * bz) <
      second.length + c * first.length + s * first.width + padding &&
    Math.abs(dx * bz + dz * bx) <
      second.width + s * first.length + c * first.width + padding
  );
}

export function bikeBlocked(
  pose: RoadBody,
  bikes: readonly RoadBody[],
  self?: RoadBody,
) {
  return bikes.some((other) => other !== self && intersectsBike(pose, other));
}
