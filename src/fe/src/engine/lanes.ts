import { bikeBlocked, type RoadBody } from "./bikeCollision";
import { redAt, stopLine } from "./signals";
import { grid, nodes, sites, distance, bounds, type Point } from "./city";

export const lanes = nodes
  .flatMap((a) =>
    a.links.map((id) => ({ a, b: nodes.find((n) => n.id === id)! })),
  )
  .filter(
    ({ a, b }) =>
      !(
        a.x === b.x &&
        ((a.x === bounds[0] && b.z > a.z) || (a.x === bounds[2] && b.z < a.z))
      ),
  );
type Lane = (typeof lanes)[number];
export function lanePoint({ a, b }: Lane, d: number, offset = grid.radius / 2) {
  const dx = Math.sign(b.x - a.x),
    dz = Math.sign(b.z - a.z);
  return { x: a.x + dx * d - dz * offset, z: a.z + dz * d + dx * offset };
}
// Dijkstra with unit costs, directed edges as states to forbid reversing.
function shortest(start: Lane, end: Lane) {
  const queue = [[start]],
    seen = new Set([start]);
  for (const route of queue) {
    const last = route.at(-1)!;
    if (last === end) return route;
    for (const next of lanes)
      if (next.a === last.b && next.b !== last.a && !seen.has(next)) {
        seen.add(next);
        queue.push([...route, next]);
      }
  }
  throw Error("No onward lane");
}
const streets = lanes.filter(
  (l) =>
    l.a.z === l.b.z &&
    (l.a.z === 0
      ? l.a.x !== bounds[0] && l.b.x !== bounds[2]
      : l.b.x !== bounds[0] && l.a.x !== bounds[2]),
);
const kinds = [
  "sedan",
  "van",
  "suv",
  "bus",
  "pickup",
  "police",
  "ambulance",
  "motorcycle",
  "bicycle",
  "hatchback",
  "estate",
  "taxi",
  "taxi",
];
export const drivers = kinds.map((kind, i) => {
  const lane = streets[(i * 5 + 3) % streets.length];
  const spawnDistance = kind === "taxi" ? 8 : 12;
  const start = lanePoint(
    lane,
    spawnDistance + Math.floor(i / streets.length) * 11,
  );
  return {
    kind,
    ...start,
    yaw: lane.b.x > lane.a.x ? 0 : Math.PI,
    goal: lane,
    blockedFor: 0,
    plan: [] as Point[],
    trip: kind === "taxi" ? i + 3 : i,
    turn: 0,
    dwell: 0,
    station: false,
    travel: 0,
    speed: 0,
    brake: false,
    node: 0,
    loop: i + 1,
    offset: 0,
  };
});
export type Driver = (typeof drivers)[number];
export function plan(car: Driver) {
  const start = car.goal;
  const service = car.kind === "bus" || car.kind === "van";
  let goal: Lane;
  do {
    car.trip++;
    goal = streets[(car.trip * 7) % streets.length];
    if (service) {
      const east = car.trip % 2 === 0;
      const row = east
        ? Math.min(...nodes.map((n) => n.z))
        : Math.max(...nodes.map((n) => n.z));
      const column = east ? bounds[2] - grid.width : bounds[2];
      goal = streets.find(
        (l) =>
          l.a.z === row &&
          Math.abs(l.a.x - column) < 0.001 &&
          l.b.x > l.a.x === east,
      )!;
    }
  } while (goal === start);
  car.goal = goal;
  trace(car, shortest(start, goal));
}
const approaches = new WeakMap<Point, { incoming: Lane; outgoing: Lane }>();
export function patrolStreets(start: Lane, trip: number, points: Point[]) {
  // Alternate a local circuit with a trip across both blocks.
  const goals = streets.filter((l) => l.a.z !== start.a.z);
  const center = (l: Lane) => (l.a.x + l.b.x) / 2;
  goals.sort(
    (a, b) =>
      Math.abs(center(a) - center(start)) - Math.abs(center(b) - center(start)),
  );
  const goal = goals[trip % goals.length];
  trace({ goal, kind: "taxi", plan: points }, shortest(start, goal));
}
function trace(car: Pick<Driver, "goal" | "kind" | "plan">, route: Lane[]) {
  const goal = car.goal,
    service = car.kind === "bus" || car.kind === "van";
  for (let i = 1; i < route.length; i++) {
    const prev = route[i - 1],
      next = route[i];
    const a = lanePoint(prev, distance(prev.a, prev.b) - 5),
      b = lanePoint(next, 5);
    approaches.set(a, { incoming: prev, outgoing: next });
    car.plan.push(a);
    const u = lanePoint(prev, distance(prev.a, prev.b)),
      v = lanePoint(next, 0);
    const bend = (x: number, y: number, p: number, q: number, t: number) =>
      x * (1 - t) ** 2 + (p + q) * 2 * t * (1 - t) + y * t * t;
    if (prev.a === next.b) {
      // A blocked through lane may require a protected turn back on the two-way avenue.
      const dx = Math.sign(prev.b.x - prev.a.x),
        dz = Math.sign(prev.b.z - prev.a.z);
      const r = grid.radius / 2;
      for (let k = 0; k <= 12; k++) {
        const theta = (k * Math.PI) / 12,
          along = r * Math.sin(theta),
          side = r * Math.cos(theta);
        car.plan.push({
          x: prev.b.x + dx * along - dz * side,
          z: prev.b.z + dz * along + dx * side,
        });
      }
    } else if (prev.a.x !== next.b.x && prev.a.z !== next.b.z) {
      for (let k = 1; k < 10; k++) {
        const t = k / 10;
        car.plan.push({
          x: bend(a.x, b.x, u.x - next.a.x, v.x, t),
          z: bend(a.z, b.z, u.z - next.a.z, v.z, t),
        });
      }
    }
    car.plan.push(b);
  }
  car.plan.push(lanePoint(goal, service ? 6 : grid.width / 2));
  if (service)
    car.plan.push(
      lanePoint(
        goal,
        car.kind === "bus"
          ? Math.abs(
              goal.a.x -
                sites.find(
                  (s) => s.id === (goal.a.z === 0 ? "bus-stop" : "public-park"),
                )!.curb[0],
            )
          : grid.width / 2,
        grid.berth,
      ),
    );
}
export function signalDistance(car: Point & { yaw: number }, time: number) {
  const vertical = Math.abs(Math.sin(car.yaw)) > 0.98;
  if (
    !redAt(time, vertical) ||
    (!vertical && Math.abs(Math.cos(car.yaw)) < 0.98)
  )
    return Infinity;
  let gap = Infinity;
  for (const n of nodes) {
    const dx = n.x - car.x,
      dz = n.z - car.z;
    const d = vertical
      ? -dz * Math.sign(Math.sin(car.yaw))
      : dx * Math.sign(Math.cos(car.yaw));
    if (Math.abs(vertical ? dx : dz) < grid.radius && d >= stopLine - 1e-5)
      gap = Math.min(gap, Math.max(0, d - stopLine));
  }
  return gap;
}
export function advance(
  car: Driver,
  dt: number,
  gap: number,
  bikes: readonly RoadBody[] = [],
) {
  if (car.dwell > 0) {
    car.dwell -= dt;
    return;
  }
  if (!car.plan.length) plan(car);
  const point = car.plan[0],
    d = distance(point, car);
  const yaw = Math.atan2(car.z - point.z, point.x - car.x);
  const angle = Math.atan2(Math.sin(yaw - car.yaw), Math.cos(yaw - car.yaw));
  car.turn = Math.max(-0.48, Math.min(0.48, angle * 2));
  const service = car.kind === "bus" || car.kind === "van";
  if (car.plan.length === 1 && service) gap = Math.min(gap, d);
  const speed = Math.min(
    car.kind === "bicycle" ? 3.6 : d < 5 && car.plan.length > 1 ? 3.9 : 6.8,
    Math.sqrt(7 * gap),
  );
  car.brake = speed < car.speed || gap < 0.1;
  car.speed += Math.max(-dt * 5, Math.min(dt * 2.6, speed - car.speed));
  const move = Math.min(gap, d, car.speed * dt);
  const nextYaw = car.yaw + angle * Math.min(1, dt * 10);
  if (
    bikes.length &&
    bikeBlocked(
      {
        kind: car.kind,
        x: car.x + move * Math.cos(yaw),
        z: car.z - move * Math.sin(yaw),
        yaw: nextYaw,
      },
      bikes,
    )
  ) {
    car.speed = 0;
    car.brake = true;
    return;
  }
  car.x += move * Math.cos(yaw);
  car.z -= move * Math.sin(yaw);
  car.travel += move;
  car.yaw = nextYaw;
  if (d - move < 0.00001) {
    car.plan.shift();
    if (!car.plan.length && service) {
      car.dwell = 4;
      car.speed = 0;
      car.station = true;
      car.brake = true;
    }
  } else car.station = false;
}

type Vehicle = Point;

function exitBlocked(lane: Lane, fleet: Vehicle[], car: Vehicle) {
  const dx = Math.sign(lane.b.x - lane.a.x),
    dz = Math.sign(lane.b.z - lane.a.z);
  return fleet.some((other) => {
    if (car === other) return false;
    const x = other.x - lane.a.x,
      z = other.z - lane.a.z;
    const along = x * dx + z * dz;
    return (
      along > 0 &&
      along < stopLine + 5.2 &&
      Math.abs(z * dx - x * dz - grid.radius / 2) < 2
    );
  });
}
function detour(car: Driver, incoming: Lane, outgoing: Lane, fleet: Vehicle[]) {
  const alternative = lanes.find(
    (l) =>
      l.a === incoming.b &&
      l !== outgoing &&
      (streets.includes(l) || l.a.x === l.b.x) &&
      !exitBlocked(l, fleet, car),
  );
  if (!alternative) return;
  car.plan.length = 0;
  trace(car, [incoming, ...shortest(alternative, car.goal)]);
  car.blockedFor = 0;
}

export function junctionGap(
  car: Driver,
  dt: number,
  taxi: Point & { speed: number },
) {
  if (car.dwell > 0) return 0;
  if (!car.plan.length) plan(car);
  const approach = approaches.get(car.plan[0]);
  if (!approach) return Infinity;
  const { incoming, outgoing } = approach;
  const left = distance(
    car,
    lanePoint(incoming, distance(incoming.a, incoming.b) - stopLine),
  );
  const forward = distance(car, incoming.b);
  if (
    forward < stopLine - 0.001 ||
    left > 12 ||
    taxi.speed > 0.05 ||
    !exitBlocked(outgoing, [taxi], car)
  ) {
    car.blockedFor = 0;
    return Infinity;
  }
  if (left < 0.1) {
    car.blockedFor += dt;
    if (car.blockedFor > 6) detour(car, incoming, outgoing, [taxi]);
  }
  return Math.max(0, left - 0.001);
}
