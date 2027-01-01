import { signalAt, canStep } from "./signals";
import { spawn } from "./world";
import { grid, footprints, cells, sites, distance, type Point } from "./city";
import { clear } from "./world";
import { BUS_BRAND, BUS_STOPS } from "./busBrand";
import { southExtensionClear } from "./southExtension";
import { isVf3PassengerCar } from "./vf3Brand";

type CarObstacle = Point & { yaw?: number; kind?: string };

function vehicleFootprint(kind?: string): readonly [number, number] {
  if (kind === "bus") return [2.89, 1.2];
  if (kind && isVf3PassengerCar(kind)) return [1.65, 0.97];
  return [2.19, 1.02];
}

function pointInsideVehicle(
  car: CarObstacle,
  x: number,
  z: number,
  margin = 0.45,
): boolean {
  const [halfLen, halfWid] = vehicleFootprint(car.kind);
  const yaw = car.yaw ?? 0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const dx = x - car.x;
  const dz = z - car.z;
  return (
    Math.abs(dx * c - dz * s) < halfLen + margin &&
    Math.abs(dx * s + dz * c) < halfWid + margin
  );
}

function blockedByVehicle(
  car: CarObstacle,
  from: Point,
  x: number,
  z: number,
  margin = 0.45,
): boolean {
  if (!pointInsideVehicle(car, x, z, margin)) return false;
  // If already inside margin (e.g. a vehicle stopped next to the pedestrian),
  // only allow steps that move strictly away from the vehicle center.
  if (pointInsideVehicle(car, from.x, from.z, margin)) {
    return distance(car, { x, z }) <= distance(car, from);
  }
  return true;
}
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

const westSidewalk = nearest({ x: -19.04, z: grid.crossing });
const westGateway = vertex(-19, 16.7);
const southApproach = vertex(-18.5, 39.8);
const cathedralStopNode = vertex(0, 39.8);
const cathedralSouthGate = vertex(0, 37.6);
const cathedralRest = vertex(0, 34);
join(westSidewalk, westGateway);
join(westGateway, southApproach);
join(southApproach, cathedralStopNode);
join(cathedralStopNode, cathedralSouthGate);
join(cathedralSouthGate, cathedralRest);

const eastSidewalk = nearest({ x: 19.04, z: grid.crossing });
const eastGateway = vertex(19, 16.7);
const cathedralEastApproach = vertex(19, 28.6);
const cathedralEastSouthCorner = vertex(19, 39.8);
const cathedralEastGate = vertex(17.4, 28.6);
const cathedralEastRest = vertex(15, 28.6);
join(eastSidewalk, eastGateway);
join(eastGateway, cathedralEastApproach);
join(cathedralStopNode, cathedralEastSouthCorner);
join(cathedralEastSouthCorner, cathedralEastApproach);
join(cathedralEastApproach, cathedralEastGate);
join(cathedralEastGate, cathedralEastRest);

const parkSidewalk = nearest({ x: 66.64, z: -grid.depth + grid.crossing });
const parkCrosswalk = vertex(
  parkSidewalk.x + grid.crossing * 2,
  parkSidewalk.z,
);
const parkStopNode = vertex(75, -20);
const parkWestGate = vertex(77.8, -14.8);
const parkRest = vertex(83, -14.8);
join(parkSidewalk, parkCrosswalk);
join(parkCrosswalk, parkStopNode);
join(parkStopNode, parkWestGate);
join(parkWestGate, parkRest);

const pedestrianClear = (x: number, z: number) =>
  clear(x, z) || southExtensionClear(x, z);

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
const northBusStop = {
  ...park,
  curb: [...BUS_STOPS[1].curb],
};
const cathedralStop = {
  ...stop,
  id: BUS_STOPS[2].id,
  curb: [...BUS_STOPS[2].curb],
  exit: [0, 37.6],
};
const jardinStop = {
  ...park,
  id: BUS_STOPS[3].id,
  curb: [...BUS_STOPS[3].curb],
  exit: [77.8, -14.8],
};
const cathedralVisit = {
  ...cathedralStop,
  id: "cathedral-visit",
  curb: [cathedralRest.x, cathedralRest.z],
  exit: [cathedralRest.x, cathedralRest.z],
};
const cathedralEastVisit = {
  ...cathedralStop,
  id: "cathedral-east-visit",
  curb: [cathedralEastRest.x, cathedralEastRest.z],
  exit: [cathedralEastRest.x, cathedralEastRest.z],
};
const jardinVisit = {
  ...jardinStop,
  id: "jardin-visit",
  curb: [parkRest.x, parkRest.z],
  exit: [parkRest.x, parkRest.z],
};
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
const residentCount = 12;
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
export const people = Array.from({ length: residentCount }, (_, i) => {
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
  const schedule = [work, shop, park];
  const start = i === 0 ? nearest({ x: spawn[0], z: spawn[2] }) : home;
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
    busPassenger: false,
    busAction: "None" as
      "None" | "Waiting" | "Boarding" | "Seated" | "Alighting",
    seatIndex: -1,
    busMotion: 0,
    busQueueIndex: -1,
    busStartX: 0,
    busStartZ: 0,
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

const initialPersonState = new Map(
  people.map(
    (person) =>
      [
        person.id,
        {
          x: person.x,
          y: person.y,
          z: person.z,
          yaw: person.yaw,
          wait: person.wait,
          schedule: [...person.schedule],
        },
      ] as const,
  ),
);

export function configureBusPassengerCount(count: number) {
  for (const person of people) {
    if (!person.busPassenger) continue;
    const initial = initialPersonState.get(person.id);
    if (!initial) continue;

    person.busPassenger = false;
    person.busQueueIndex = -1;
    person.busAction = "None";
    person.riding = false;
    person.seatIndex = -1;
    person.busMotion = 0;
    person.busStartX = 0;
    person.busStartZ = 0;
    person.stationary = true;
    person.x = initial.x;
    person.y = initial.y;
    person.z = initial.z;
    person.yaw = initial.yaw;
    person.wait = initial.wait;
    person.state = "Idle";
    person.route = [];
    person.schedule = [...initial.schedule];
    person.seating = false;
    person.moving = false;
    person.crossing = false;
    person.returning = false;
    person.stuck = 0;
    person.target = null;
    person.best = Infinity;
    person.bypass = null;
  }

  const passengerLimit = Number.isFinite(count)
    ? Math.max(0, Math.floor(count))
    : 0;
  const passengers = people
    .filter(
      (person) =>
        person.id !== 0 &&
        BUS_BRAND.passengers.roles.includes(
          person.role as (typeof BUS_BRAND.passengers.roles)[number],
        ),
    )
    .slice(0, passengerLimit);

  for (const [index, person] of passengers.entries()) {
    person.busPassenger = true;
    person.busQueueIndex = index;
    person.stationary = false;
    person.x = northBusStop.curb[0] - index * BUS_BRAND.passengers.queueSpacing;
    person.z = northBusStop.curb[1];
    person.yaw = Math.PI;
    person.wait = 0;
    person.state = "Idle";
    person.route = [];
    person.schedule = [
      northBusStop,
      index % 2 === 0 ? cathedralStop : jardinStop,
      index % 2 === 0
        ? index === 4
          ? cathedralEastVisit
          : cathedralVisit
        : jardinVisit,
      index % 2 === 0 ? cathedralStop : jardinStop,
      stop,
      ...person.schedule.filter(
        (destination) => destination !== stop && destination !== park,
      ),
    ];
  }
}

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
    if (person.busPassenger) return;
    person.x = npc.position.x;
    person.y = npc.position.y;
    person.z = npc.position.z;
    person.yaw = npc.rotation.y;
  });
  return true;
}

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
  const entrance = gate(current);
  const waitingForBus =
    p.busPassenger && BUS_STOPS.some((busStop) => busStop.id === current.id);
  const goal = waitingForBus
    ? {
        x:
          current.id === jardinStop.id
            ? entrance.x + 1.1
            : current.id === northBusStop.id
              ? current.curb[0] -
                p.busQueueIndex * BUS_BRAND.passengers.queueSpacing
              : entrance.x -
                p.busQueueIndex * BUS_BRAND.passengers.queueSpacing,
        z:
          current.id === jardinStop.id
            ? entrance.z + p.busQueueIndex * BUS_BRAND.passengers.queueSpacing
            : current.id === cathedralStop.id
              ? entrance.z - 1.1
              : current.id === northBusStop.id
                ? current.curb[1]
                : entrance.z,
      }
    : entrance;
  if (p.seating) {
    p.seating = false;
    p.yaw = Math.PI;
    p.state = "Sitting";
    p.wait = 5;
    return;
  }
  if (distance(p, goal) > 0.85) {
    const start = nearest(p);
    const destination = nearest(goal);
    p.route =
      start === destination ? [goal] : [...path(start, destination), goal];
    p.state = "Walking";
    return;
  }
  if (waitingForBus) {
    p.state = "Waiting";
    p.busAction = "Waiting";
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
  if (
    current.id === cathedralVisit.id ||
    current.id === cathedralEastVisit.id ||
    current.id === jardinVisit.id
  ) {
    p.seating = true;
    p.state = "Walking";
    p.route = [{ x: current.exit[0], z: current.exit[1] }];
    return;
  }
  p.state = "EnteringBuilding";
  p.route = [{ x: current.exit[0], z: current.exit[1] }];
}

function openSegment(a: Point, b: Point) {
  const steps = Math.ceil(distance(a, b) / 0.09);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!pedestrianClear(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t))
      return false;
  }
  return true;
}

// Keep the scheduled waypoint, even when a corner requires backing up first.
function aroundCorner(
  p: Person,
  goal: Point,
  player: Point,
  cars: readonly CarObstacle[],
) {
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
  const obstacles = [player, ...people.filter((q) => q !== p && !q.riding)];
  function freePath(v: Point) {
    const dx = v.x - p.x;
    const dz = v.z - p.z;
    const denom = dx * dx + dz * dz || 1;
    const clearOfPeople = obstacles.every((q) => {
      const r = q === player ? 0.78 : 0.54;
      const t = Math.max(
        0,
        Math.min(1, ((q.x - p.x) * dx + (q.z - p.z) * dz) / denom),
      );
      return (
        Math.hypot(q.x - p.x - t * dx, q.z - p.z - t * dz) >=
        Math.min(r, distance(q, p))
      );
    });
    if (!clearOfPeople) return false;
    for (let step = 1; step <= 4; step++) {
      const f = step / 4;
      const sx = p.x + dx * f;
      const sz = p.z + dz * f;
      if (cars.some((c) => blockedByVehicle(c, p, sx, sz, 0.45))) return false;
    }
    return true;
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

export function walk(
  dt: number,
  time: number,
  player: Point,
  cars: readonly CarObstacle[],
) {
  for (const p of people) {
    p.moving = false;
    if (p === conversation.person) {
      p.stuck = 0;
      p.yaw = Math.atan2(player.x - p.x, player.z - p.z);
      continue;
    }
    if (p.stationary) continue;
    if (p.busAction === "Waiting") {
      const current = p.schedule[p.stage];
      const stop = BUS_STOPS.find((busStop) => busStop.id === current?.id);
      if (stop) p.yaw = Math.atan2(stop.queueFacing[0], stop.queueFacing[1]);
      continue;
    }
    if (p.busAction === "Boarding" || p.busAction === "Alighting") continue;
    if (p.riding) {
      p.stuck = 0;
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
            pedestrianClear(x, z) &&
            distance({ x, z }, player) > 0.72 &&
            !people.some(
              (q) => q !== p && !q.riding && distance(q, { x, z }) < 0.53,
            ) &&
            cars.every((c) => !blockedByVehicle(c, p, x, z, 0.45))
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
        !pedestrianClear(x, z) ||
        blocked(player, 0.78) ||
        people.some((q) => q !== p && !q.riding && blocked(q, 0.54)) ||
        cars.some((c) => blockedByVehicle(c, p, x, z, 0.45))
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
          pedestrianClear(nx, nz) &&
          (p.crossing ||
            (canStep(p, nx, p.z, time) &&
              canStep({ x: nx, z: p.z }, nx, nz, time))) &&
          distance({ x: nx, z: nz }, player) > 0.72 &&
          cars.every((c) => !blockedByVehicle(c, p, nx, nz, 0.45))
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
