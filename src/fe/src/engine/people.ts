import { signalAt, canStep } from "./signals";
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
const crossings = new WeakMap<Point, boolean>();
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
    }
  }
const nearest = (p: Point) =>
  walks.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b));
function path(a: Vertex, b: Vertex) {
  const paths = [[a]],
    seen = new Set([a]);
  for (const list of paths) {
    const last = list.at(-1)!;
    if (last === b)
      return list.slice(1).map((next, i) => {
        const start = list[i];
        if (Math.abs(distance(start, next) - grid.crossing * 2) >= 0.01)
          return next;
        const target = { x: next.x, z: next.z };
        crossings.set(target, start.x === next.x);
        return target;
      });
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
const usedInitialHomes = new Set<Vertex>();
export const people = Array.from({ length: 12 }, (_, i) => {
  let homeIdx = (i * 17 + 3) % walks.length;
  while (
    usedInitialHomes.has(walks[homeIdx]) &&
    usedInitialHomes.size < walks.length
  ) {
    homeIdx = (homeIdx + 1) % walks.length;
  }
  const home = walks[homeIdx];
  usedInitialHomes.add(home);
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
    name: "",
    stationary: true,
    role: roles[i % 8],
    home,
    schedule,
    x: start.x + (i === 0 ? 1.15 : 0),
    y: 0,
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
    target: null as Point | null,
    best: Infinity,
    bypass: null as Point | null,
  };
});

const PEDESTRIAN_SPAWN_CLEARANCE = 0.72;
for (const person of [...people].reverse()) {
  const overlapsAnother = people.some(
    (other) =>
      other !== person &&
      Math.hypot(person.x - other.x, person.z - other.z) <
        PEDESTRIAN_SPAWN_CLEARANCE,
  );
  if (!overlapsAnother) continue;
  const safeSidewalkNode = walks
    .map((node) => ({
      node,
      distance: Math.hypot(person.x - node.x, person.z - node.z),
    }))
    .filter(({ node }) =>
      people.every(
        (other) =>
          other === person ||
          Math.hypot(node.x - other.x, node.z - other.z) >=
            PEDESTRIAN_SPAWN_CLEARANCE,
      ),
    )
    .sort((left, right) => left.distance - right.distance)[0]?.node;
  if (!safeSidewalkNode) {
    throw new Error(
      `No collision-free sidewalk spawn found for pedestrian ${person.id}`,
    );
  }
  person.x = safeSidewalkNode.x;
  person.z = safeSidewalkNode.z;
}

export type Person = (typeof people)[number];
export const conversation = { person: null as Person | null };

export function syncOutdoorNpcSnapshot(
  npcs: Array<{
    id: number;
    npcCode: string;
    name: string;
    roleCode: string;
    buildingId: number | null;
    position: { x: number; y: number; z: number };
    rotation: { y: number };
  }>,
): boolean {
  const outdoorNpcs = npcs
    .filter((npc) => npc.buildingId === null)
    .sort((left, right) => left.npcCode.localeCompare(right.npcCode));
  if (outdoorNpcs.length !== people.length) return false;
  outdoorNpcs.forEach((npc, index) => {
    const person = people[index];
    person.x = npc.position.x;
    person.y = npc.position.y;
    person.z = npc.position.z;
    person.yaw = npc.rotation.y;
  });
  return true;
}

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
    p.route = nearest(p) === goal ? [goal] : path(nearest(p), goal);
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

function openSegment(a: Point, b: Point) {
  const steps = Math.ceil(distance(a, b) / 0.09);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!clear(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
  }
  return true;
}

// Keep the scheduled waypoint, even when a corner requires backing up first.
function aroundCorner(p: Person, goal: Point, player: Point, cars: Point[]) {
  const options = [
    { x: p.x, z: goal.z },
    { x: goal.x, z: p.z },
    ...walks.filter((v) => distance(p, v) < 3),
  ];
  for (const radius of [0.65, 1.2, 2, 3]) {
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      options.push({
        x: p.x + radius * Math.sin(a),
        z: p.z + radius * Math.cos(a),
      });
    }
  }
  const obstacles = [
    player,
    ...people.filter((q) => q !== p && !q.riding),
    ...cars,
  ];
  function freePath(v: Point) {
    return obstacles.every((q) => {
      const r = q === player ? 0.78 : cars.includes(q) ? 2.39 : 0.54;
      const dx = v.x - p.x,
        dz = v.z - p.z;
      const t = Math.max(
        0,
        Math.min(
          1,
          ((q.x - p.x) * dx + (q.z - p.z) * dz) / (dx * dx + dz * dz),
        ),
      );
      return (
        Math.hypot(q.x - p.x - t * dx, q.z - p.z - t * dz) >=
        Math.min(r, distance(q, p))
      );
    });
  }
  const cost = (v: Point) => distance(p, v) + distance(v, goal);
  return (
    options
      .filter(
        (v) =>
          distance(p, v) > 0.25 &&
          distance(p, v) < 4 &&
          distance(v, goal) > 0.12,
      )
      .sort((a, b) => cost(a) - cost(b))
      .find((v) => freePath(v) && openSegment(p, v) && openSegment(v, goal)) ??
    null
  );
}

export function walk(dt: number, time: number, player: Point, cars: Point[]) {
  for (const p of people) {
    p.moving = false;
    if (p === conversation.person) {
      p.stuck = 0;
      p.yaw = Math.atan2(player.x - p.x, player.z - p.z);
      continue;
    }
    if (p.stationary) continue;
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
      p.target = null;
      p.stuck = 0;
      itinerary(p);
      continue;
    }
    const next = p.route[0],
      d = distance(p, next);
    if (p.target !== next) {
      p.target = next;
      p.best = d;
      p.bypass = null;
      p.stuck = 0;
    }
    const crowdedTarget = people.some(
      (q) =>
        q !== p &&
        !q.riding &&
        Math.abs(q.x - next.x) < 1.05 &&
        Math.abs(q.z - next.z) < 1.05 &&
        distance(q, next) < 1.05,
    );
    if (
      d < (p.state === "ExitingBuilding" ? 0.48 : 0.09) ||
      (d < (p.crossing ? 1.1 : 0.85) &&
        (p.route.length > 1 || p.stuck > 0.6) &&
        crowdedTarget)
    ) {
      p.route.shift();
      p.crossing = false;
      p.stuck = 0;
      if (p.state === "CrossingRoad") p.state = "Walking";
      continue;
    }

    const vertical = crossings.get(next);
    if (!p.crossing && vertical !== undefined) {
      if (
        !signalAt(time, vertical).walk ||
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
    if (p.bypass && distance(p, p.bypass) < 0.09) {
      p.bypass = null;
      p.best = d;
      p.stuck = 0;
    }
    const remaining = p.bypass ? distance(p, p.bypass) : d;
    if (remaining < p.best - 0.08) {
      p.best = remaining;
      p.stuck = 0;
    } else p.stuck += dt;
    if (p.stuck > 1.15) {
      p.bypass = aroundCorner(p, next, player, cars);
      p.best = p.bypass ? distance(p, p.bypass) : d;
      p.stuck = 0;
    }
    const aim = p.bypass ?? next;
    const yaw = Math.atan2(aim.x - p.x, aim.z - p.z);
    const angle = yaw - p.yaw;
    p.yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 9);
    const move = Math.min(
      distance(p, aim),
      dt * (p.role === "Runner" ? 2.7 : p.crossing ? 2 : 1.43),
    );
    for (const turn of [0, 0.95, -0.95, 1.57, -1.57, 2.2, -2.2]) {
      const x = p.x + Math.sin(yaw + turn) * move,
        z = p.z + Math.cos(yaw + turn) * move;
      const blocked = (other: Point, r: number) => {
        const dx = other.x - x,
          dz = other.z - z;
        if (Math.abs(dx) >= r || Math.abs(dz) >= r) return false;
        const gap = Math.hypot(dx, dz);
        return gap < r && distance(other, p) >= gap;
      };
      if (
        (!p.crossing &&
          (!canStep(p, x, p.z, time) || !canStep({ x, z: p.z }, x, z, time))) ||
        !clear(x, z) ||
        blocked(player, 0.78) ||
        people.some((q) => q !== p && !q.riding && blocked(q, 0.54)) ||
        cars.some((c) => blocked(c, 2.39))
      )
        continue;
      p.x = x;
      p.z = z;
      p.phase += move * 4.8;
      p.moving = true;
      break;
    }
  }

  // Soft pairwise crowd separation so waiting/idle/exiting pedestrians never stack on the same point
  const minGap = 0.62;
  for (let i = 0; i < people.length; i++) {
    const a = people[i];
    if (a.stationary || a.riding || a.state === "Sitting") continue;
    for (let j = i + 1; j < people.length; j++) {
      const b = people[j];
      if (b.stationary || b.riding || b.state === "Sitting") continue;
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= minGap) continue;
      if (dist < 0.001) {
        const ang = ((a.id * 13 + b.id * 7) % 12) * (Math.PI / 6);
        dx = Math.sin(ang);
        dz = Math.cos(ang);
      } else {
        dx /= dist;
        dz /= dist;
      }
      const push = Math.min(0.18, (minGap - dist) * 0.52);
      const tryShift = (p: Person, sx: number, sz: number) => {
        if (p === conversation.person) return;
        const nx = p.x + sx;
        const nz = p.z + sz;
        if (
          clear(nx, nz) &&
          (p.crossing ||
            (canStep(p, nx, p.z, time) &&
              canStep({ x: nx, z: p.z }, nx, nz, time))) &&
          distance({ x: nx, z: nz }, player) > 0.72 &&
          cars.every(
            (c) =>
              distance(c, { x: nx, z: nz }) >= Math.min(2.39, distance(c, p)),
          )
        ) {
          p.x = nx;
          p.z = nz;
        }
      };
      tryShift(a, -dx * push, -dz * push);
      tryShift(b, dx * push, dz * push);
    }
  }
}
