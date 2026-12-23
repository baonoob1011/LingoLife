import { spawn } from "./world";
import { grid, footprints, cells, sites, distance, type Point } from "./city";
import { clear } from "./world";
import { drivers } from "./lanes";
type Vertex = Point & { links: Vertex[] };
export const walks: Vertex[] = [];
function vertex(x: number, z: number) {
  const node = { x, z, links: [] as Vertex[] };
  walks.push(node);
  return node;
}
function join(a: Vertex, b: Vertex) {
  a.links.push(b);
  b.links.push(a);
}

const corners: Vertex[] = [];
const crossings = new Set<Vertex>();
for (const c of cells)
  for (const side of [-1, 1]) {
    const z = c.z + side * grid.crossing;
    const row = [
      c.bounds[0] + grid.crossing,
      ...footprints
        .filter((f) => f.cell === c.id && f.side === side)
        .map((f) => f.x)
        .sort((a, b) => a - b),
      c.bounds[2] - grid.crossing,
    ].map((x) => vertex(x, z));
    for (let i = 1; i < row.length; i++) join(row[i - 1], row[i]);
    corners.push(row[0], row[row.length - 1]);
  }
for (const a of corners)
  for (const b of corners) {
    const across = Math.abs(distance(a, b) - grid.crossing * 2) < 0.01;
    if (
      (a.x === b.x && a.z < b.z && b.z - a.z < grid.depth - 0.01) ||
      (a.z === b.z && a.x < b.x && across)
    ) {
      join(a, b);
      if (across) {
        crossings.add(a);
        crossings.add(b);
      }
    }
  }
const nearest = (p: Point) =>
  walks.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b));
function path(a: Vertex, b: Vertex) {
  const paths = [[a]],
    seen = new Set([a]);
  for (const list of paths) {
    const last = list.at(-1)!;
    if (last === b) return list.slice(1);
    for (const next of last.links)
      if (!seen.has(next)) {
        paths.push([...list, next]);
        seen.add(next);
      }
  }
  throw Error("Disconnected sidewalk");
}
const stop = sites.find((s) => s.id === "bus-stop")!,
  park = sites.find((s) => s.id === "public-park")!;
const gate = (s: typeof stop) => nearest({ x: s.curb[0], z: s.curb[1] });
const bench = cells
  .find((c) => c.id === park.cell)!
  .props.find(([key, , , side]) => key === "Bench" && side === park.side)!;
const seat = { x: Number(bench[1]), z: Number(bench[2]) + 0.64 };
const roles = [
  "Student",
  "Shopper",
  "Runner",
  "Visitor",
  "Clerk",
  "Courier",
  "Commuter",
  "Designer",
];
type State =
  | "Idle"
  | "Walking"
  | "Waiting"
  | "CrossingRoad"
  | "Shopping"
  | "Talking"
  | "Working"
  | "Sitting"
  | "EnteringBuilding"
  | "ExitingBuilding"
  | "BoardingBus"
  | "ReturningHome";
export const people = Array.from({ length: 24 }, (_, i) => {
  const home = walks[(i * 17 + 3) % walks.length];
  const work = sites[(i * 7) % sites.length];
  const shop = sites[(i * 5 + 3) % sites.length];
  const schedule = i === 6 ? [stop, park] : [work, shop, park];
  const start =
    i === 0
      ? nearest({ x: spawn[0], z: spawn[2] })
      : i === 6
        ? gate(stop)
        : home;
  return {
    id: i,
    role: roles[i % 8],
    home,
    schedule,
    x: start.x + (i === 0 ? 1.15 : 0),
    z: start.z,
    yaw: i === 0 ? -0.5 : Math.PI,
    phase: i,
    wait: i === 0 ? 20 : i % 5,
    stage: 0,
    state: "Idle" as State,
    route: [] as Point[],
    riding: false,
    seating: false,
    moving: false,
    crossing: false,
    returning: false,
    stuck: 0,
  };
});
export type Person = (typeof people)[number];
export const conversation = { person: null as Person | null };

const bus = drivers.find((d) => d.kind === "bus")!;
function itinerary(p: Person) {
  const current = p.schedule[p.stage];
  if (
    p.state === "Shopping" ||
    p.state === "Working" ||
    p.state === "Sitting"
  ) {
    p.state = "ExitingBuilding";
    p.route = [gate(current)];
    p.stage++;
    return;
  }
  if (!current) {
    if (p.returning) {
      p.returning = false;
      p.stage = 0;
      p.wait = 8;
      p.state = "Idle";
      return;
    }
    p.returning = true;
    p.state = "ReturningHome";
    p.route = path(nearest(p), p.home);
    return;
  }
  if (p.state === "EnteringBuilding") {
    p.state = p.stage === 0 ? "Working" : "Shopping";
    p.wait = 7;
    return;
  }
  const goal = gate(current);
  if (p.seating) {
    p.seating = false;
    p.yaw = Math.PI;
    p.state = "Sitting";
    p.wait = 5;
    return;
  }
  if (distance(p, goal) > 0.85) {
    p.route = path(nearest(p), goal);
    p.state = "Walking";
    return;
  }
  if (current === stop && p.id === 6) {
    p.state = "Waiting";
    if (bus.dwell > 1 && distance(bus, p) < 5) {
      p.riding = true;
      p.state = "BoardingBus";
      p.stage = 1;
    }
    return;
  }
  if (current === park) {
    const occupied = people.find(
      (other) => other !== p && (other.state === "Sitting" || other.seating),
    );
    if (occupied) {
      p.stage++;
      p.wait = 2;
      p.state = "Idle";
      return;
    }
    p.seating = true;
    p.state = "Walking";
    p.route = [seat];
    return;
  }
  p.state = "EnteringBuilding";
  p.route = [{ x: current.exit[0], z: current.exit[1] }];
}
export function walk(dt: number, time: number, player: Point, cars: Point[]) {
  for (const p of people) {
    p.moving = false;
    if (p === conversation.person) {
      p.stuck = 0;
      p.yaw = Math.atan2(player.x - p.x, player.z - p.z);
      continue;
    }
    if (p.riding) {
      p.stuck = 0;
      if (bus.dwell > 1 && distance(bus, gate(park)) < 6) {
        p.riding = false;
        p.x = gate(park).x;
        p.z = gate(park).z;
      }
      continue;
    }
    if (p.wait > 0) {
      p.stuck = 0;
      p.wait -= dt;
      continue;
    }
    if (!p.route.length) {
      p.stuck = 0;
      itinerary(p);
      continue;
    }
    const next = p.route[0],
      d = distance(p, next);
    const crowdedTarget = people.some(
      (q) => q !== p && !q.riding && distance(q, next) < 1.05,
    );
    if (
      d < 0.04 ||
      (d < (p.crossing ? 1.1 : 0.85) &&
        (p.route.length > 1 || p.stuck > 1.5) &&
        crowdedTarget)
    ) {
      p.route.shift();
      p.crossing = false;
      p.stuck = 0;
      if (p.state === "CrossingRoad") p.state = "Walking";
      continue;
    }

    if (
      !p.crossing &&
      crossings.has(next as Vertex) &&
      Math.abs(d - 2 * grid.crossing) < 0.8 &&
      (Math.abs(p.x - next.x) < 1 || Math.abs(p.z - next.z) < 1)
    ) {
      if (
        time % 24 < 19 ||
        time % 24 > 22 ||
        cars.some((c) => distance(c, p) + distance(c, next) < d + 2)
      ) {
        p.state = "Waiting";
        p.stuck = 0;
        // Keep a queue on the pavement when a turning car is holding the crossing.
        const corner = nearest(p);
        const car = cars.find(
          (c) => distance(c, p) < 2.85 && distance(c, corner) > distance(c, p),
        );
        if (car) {
          const step = Math.min(
            1,
            (dt * 1.4) / Math.max(0.01, distance(p, corner)),
          );
          const x = p.x + (corner.x - p.x) * step,
            z = p.z + (corner.z - p.z) * step;
          if (
            clear(x, z) &&
            distance({ x, z }, player) > 0.72 &&
            !people.some(
              (q) => q !== p && !q.riding && distance(q, { x, z }) < 0.53,
            ) &&
            cars.every(
              (c) => distance(c, { x, z }) >= Math.min(2.39, distance(c, p)),
            )
          ) {
            p.x = x;
            p.z = z;
            p.moving = true;
            p.phase += dt * 5;
          }
        }
        continue;
      }
      p.crossing = true;
    }
    if (p.state === "Waiting" || p.crossing)
      p.state = p.crossing ? "CrossingRoad" : "Walking";
    const yaw = Math.atan2(next.x - p.x, next.z - p.z);
    const angle = yaw - p.yaw;
    p.yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 9);
    const move = Math.min(
      d,
      dt * (p.role === "Runner" ? 2.7 : p.crossing ? 2 : 1.43),
    );
    const softPass = p.stuck > 1.2;
    const turns = softPass ? [0] : [0, 0.95, -0.95, 1.65, -1.65];
    for (const turn of turns) {
      const x = p.x + Math.sin(yaw + turn) * move,
        z = p.z + Math.cos(yaw + turn) * move;
      const blocked = (other: Point, r: number) =>
        Math.hypot(other.x - x, other.z - z) < r &&
        distance(other, p) >= Math.hypot(other.x - x, other.z - z);
      if (
        !clear(x, z) ||
        blocked(player, 0.78) ||
        (!softPass &&
          people.some((q) => q !== p && !q.riding && blocked(q, 0.54))) ||
        cars.some((c) => blocked(c, 2.39))
      )
        continue;
      p.x = x;
      p.z = z;
      p.phase += move * 4.8;
      p.moving = true;
      p.stuck = 0;
      break;
    }
    if (!p.moving) {
      p.stuck += dt;
      if (p.stuck > 3.5) {
        p.route.length = 0;
        p.crossing = false;
        p.seating = false;
        p.stuck = 0;
        if (p.state === "EnteringBuilding" || p.state === "ExitingBuilding") {
          p.stage++;
          p.state = "Idle";
        }
      }
    }
  }
}
