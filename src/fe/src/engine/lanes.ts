import { intersectsBike, type RoadBody } from "./bikeCollision";
import { redAt, stopLine } from "./signals";
import {
  grid,
  isPerimeterCornerNode,
  nodes,
  distance,
  type Point,
} from "./city";
import { isVf3PassengerCar } from "./vf3Brand";
import { BUS_STOPS } from "./busBrand";

export function vehicleHalfLength(kind?: string): number {
  if (!kind || kind === "bicycle") return 0.96;
  if (kind === "bus") return 2.89;
  return isVf3PassengerCar(kind) ? 1.65 : 2.19;
}

const _probeBody: RoadBody = { x: 0, z: 0, yaw: 0, kind: undefined };

export const lanes = nodes.flatMap((a) =>
  a.links.map((id) => ({ a, b: nodes.find((n) => n.id === id)! })),
);
export type Lane = (typeof lanes)[number];

export type RouteVehicleState = Point & {
  yaw: number;
  kind?: string;
  speed: number;
  blockedFor: number;
  outside: boolean;
  vehicle: object;
};

export type RouteContext = {
  time: number;
  vehicles: readonly RouteVehicleState[];
};

export function lanePoint({ a, b }: Lane, d: number, offset = grid.radius / 2) {
  const dx = Math.sign(b.x - a.x),
    dz = Math.sign(b.z - a.z);
  return { x: a.x + dx * d - dz * offset, z: a.z + dz * d + dx * offset };
}
function vehicleOccupiesLane(lane: Lane, vehicle: RouteVehicleState): boolean {
  const dx = Math.sign(lane.b.x - lane.a.x);
  const dz = Math.sign(lane.b.z - lane.a.z);
  const laneLength = distance(lane.a, lane.b);
  const relativeX = vehicle.x - lane.a.x;
  const relativeZ = vehicle.z - lane.a.z;
  const along = relativeX * dx + relativeZ * dz;
  const lateral = relativeZ * dx - relativeX * dz;
  const laneOffset = grid.radius / 2;
  const facing = vehicle.yaw;
  const facingDot = Math.cos(facing) * dx - Math.sin(facing) * dz;
  return (
    along >= -2.2 &&
    along <= laneLength + 2.2 &&
    Math.abs(lateral - laneOffset) < grid.radius * 0.28 &&
    (vehicle.outside || facingDot > 0.15)
  );
}

function laneCost(lane: Lane, context?: RouteContext, owner?: object): number {
  const base = distance(lane.a, lane.b);
  if (!context) return base;
  const capacity = Math.max(1, Math.floor(base / 6.2));
  let occupancy = 0;
  let stalled = 0;
  let outside = 0;
  for (const vehicle of context.vehicles) {
    if (vehicle.vehicle === owner || !vehicleOccupiesLane(lane, vehicle))
      continue;
    occupancy += 1;
    if (vehicle.speed < 0.2 && vehicle.blockedFor > 2) stalled += 1;
    if (vehicle.outside) outside += 1;
  }
  const congestionRatio = occupancy / capacity;
  const vertical = Math.abs(lane.a.x - lane.b.x) < 0.001;
  const redPenalty = redAt(context.time, vertical) ? base * 0.28 : 0;
  return (
    base +
    base * congestionRatio * congestionRatio * 0.85 +
    stalled * 65 +
    outside * 240 +
    redPenalty
  );
}

function turnCost(previous: Lane, next: Lane): number {
  const ax = Math.sign(previous.b.x - previous.a.x);
  const az = Math.sign(previous.b.z - previous.a.z);
  const bx = Math.sign(next.b.x - next.a.x);
  const bz = Math.sign(next.b.z - next.a.z);
  const dot = ax * bx + az * bz;
  if (dot > 0.5) return 0;
  if (dot < -0.5) return 2.5;
  // Right-hand traffic in XZ plane (positive cross = right turn, negative = left turn)
  const cross = ax * bz - az * bx;
  return cross > 0 ? 0.4 : 1.0;
}

export function findLaneRoute(
  start: Lane,
  end: Lane,
  context?: RouteContext,
  owner?: object,
): Lane[] {
  const costs = new Map<Lane, number>([
    [start, laneCost(start, context, owner)],
  ]);
  const previous = new Map<Lane, Lane>();
  const pending = new Set(lanes);

  while (pending.size) {
    let current: Lane | undefined;
    let currentCost = Infinity;
    for (const lane of pending) {
      const cost = costs.get(lane) ?? Infinity;
      if (cost < currentCost) {
        current = lane;
        currentCost = cost;
      }
    }
    if (!current || !Number.isFinite(currentCost)) break;
    pending.delete(current);
    if (current === end) {
      const result = [current];
      while (previous.has(result[0])) result.unshift(previous.get(result[0])!);
      return result;
    }

    for (const next of lanes) {
      if (!pending.has(next) || next.a !== current.b || next.b === current.a)
        continue;
      const candidate =
        currentCost + laneCost(next, context, owner) + turnCost(current, next);
      if (candidate < (costs.get(next) ?? Infinity)) {
        costs.set(next, candidate);
        previous.set(next, current);
      }
    }
  }
  throw Error("No onward lane");
}

export function laneRouteCost(
  route: readonly Lane[],
  context?: RouteContext,
  owner?: object,
): number {
  let cost = 0;
  for (let index = 0; index < route.length; index++) {
    cost += laneCost(route[index], context, owner);
    if (index > 0) cost += turnCost(route[index - 1], route[index]);
  }
  return cost;
}

export function dynamicLaneEdgeCost(
  from: Point,
  to: Point,
  context: RouteContext,
  owner?: object,
): number {
  const lane = lanes.find(
    (candidate) => candidate.a === from && candidate.b === to,
  );
  return lane ? laneCost(lane, context, owner) : distance(from, to);
}
const streets = lanes.filter((l) => l.a.z === l.b.z);
const INITIAL_DRIVER_SPECS: readonly {
  kind: string;
  fromId: string;
  toId: string;
  distance: number;
}[] = [
  // VinBus starts near North Public Park stop where initial bus passengers queue
  {
    kind: "bus",
    fromId: BUS_STOPS[1].from,
    toId: BUS_STOPS[1].to,
    distance: 22.9,
  },
  // Sedan starts in Garden / East street heading east
  { kind: "sedan", fromId: "0:0", toId: "1:0", distance: 14 },
  // SUV starts on South Cathedral Loop heading east
  { kind: "suv", fromId: "-1:1", toId: "0:1", distance: 14 },
  // Hatchback starts on Jardin Royal Park North Loop heading east
  { kind: "hatchback", fromId: "1:-2", toId: "2:-2", distance: 20 },
];
export const drivers = INITIAL_DRIVER_SPECS.map((spec, i) => {
  const lane =
    lanes.find((l) => l.a.id === spec.fromId && l.b.id === spec.toId) ??
    streets[i % streets.length];
  const start = lanePoint(lane, spec.distance);
  return {
    kind: spec.kind,
    ...start,
    yaw: lane.b.x > lane.a.x ? 0 : Math.PI,
    goal: lane,
    blockedFor: 0,
    rerouteCooldown: 0,
    junctionWaitSince: Infinity,
    waitForIndex: -1,
    laneRoute: [] as Lane[],
    plan: [] as Point[],
    trip: spec.kind === "bus" ? 1 : i,
    turn: 0,
    dwell: 0,
    station: false,
    travel: 0,
    reverseTravel: 0,
    speed: 0,
    brake: false,
    node: 0,
    loop: i + 1,
    offset: 0,
  };
});

export function findNearestLaneForPose(
  x: number,
  z: number,
  yaw: number,
): Lane {
  const dirX = Math.cos(yaw);
  const dirZ = -Math.sin(yaw);
  let best = streets[0];
  let bestScore = Infinity;
  for (const lane of lanes) {
    const len = distance(lane.a, lane.b);
    if (len < 1) continue;
    const dx = (lane.b.x - lane.a.x) / len;
    const dz = (lane.b.z - lane.a.z) / len;
    const relX = x - lane.a.x;
    const relZ = z - lane.a.z;
    const along = Math.max(0, Math.min(len, relX * dx + relZ * dz));
    const pt = lanePoint(lane, along);
    const dist = Math.hypot(x - pt.x, z - pt.z);
    const dot = dirX * dx + dirZ * dz;
    const score = dist + (1 - dot) * 4;
    if (score < bestScore) {
      bestScore = score;
      best = lane;
    }
  }
  return best;
}
export type Driver = (typeof drivers)[number];
export type RoutableVehicle = Pick<
  Driver,
  "goal" | "kind" | "plan" | "laneRoute"
> & {
  blockedFor?: number;
  rerouteCooldown?: number;
  junctionWaitSince?: number;
};

export function plan(car: Driver, context?: RouteContext) {
  const start = car.goal;
  if (car.kind === "bus") {
    let nextStop = BUS_STOPS[car.trip % BUS_STOPS.length];
    // A restored bus may already have passed the berth on its current lane.
    if (
      start.a.id === nextStop.from &&
      start.b.id === nextStop.to &&
      (nextStop.curb[0] - car.x) * Math.sign(start.b.x - start.a.x) +
        (nextStop.curb[1] - car.z) * Math.sign(start.b.z - start.a.z) <=
        0
    ) {
      car.trip++;
      nextStop = BUS_STOPS[car.trip % BUS_STOPS.length];
    }
    const goal = lanes.find(
      (lane) => lane.a.id === nextStop.from && lane.b.id === nextStop.to,
    );
    if (!goal) throw new Error(`Missing bus stop lane: ${nextStop.id}`);
    car.trip++;
    car.goal = goal;
  } else {
    do {
      car.trip++;
      car.goal = streets[(car.trip * 7) % streets.length];
    } while (car.goal === start);
  }
  trace(car, findLaneRoute(start, car.goal, context, car));
  // On handoff inside a junction the approach and first turn samples can
  // already be behind the vehicle. Keep the exit and subsequent legs intact.
  const dx = Math.sign(start.b.x - start.a.x);
  const dz = Math.sign(start.b.z - start.a.z);
  while (
    car.plan.length > 1 &&
    approaches.get(car.plan[0])?.incoming === start
  ) {
    const approach = car.plan[0];
    if ((approach.x - car.x) * dx + (approach.z - car.z) * dz >= 0) break;
    car.plan.shift();
    while (
      car.plan.length > 1 &&
      distance(car.plan[0], start.b) < 5 &&
      (car.plan[0].x - car.x) * dx + (car.plan[0].z - car.z) * dz < 0
    )
      car.plan.shift();
  }
}
const approaches = new WeakMap<Point, { incoming: Lane; outgoing: Lane }>();
export function patrolStreets(
  start: Lane,
  trip: number,
  points: Point[],
  context?: RouteContext,
  owner?: object,
): { goal: Lane; route: Lane[] } {
  // Alternate a local circuit with a trip across both blocks.
  const goals = streets.filter((l) => l.a.z !== start.a.z);
  const center = (l: Lane) => (l.a.x + l.b.x) / 2;
  goals.sort(
    (a, b) =>
      Math.abs(center(a) - center(start)) - Math.abs(center(b) - center(start)),
  );
  const goal = goals[trip % goals.length];
  const route = findLaneRoute(start, goal, context, owner);
  trace({ goal, kind: "taxi", plan: points, laneRoute: [] }, route);
  return { goal, route };
}

function trace(
  car: Pick<Driver, "goal" | "kind" | "plan" | "laneRoute">,
  route: Lane[],
) {
  car.laneRoute = route;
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
  const goalLength = distance(goal.a, goal.b);
  if (car.kind !== "bus" || route.length > 1)
    car.plan.push(lanePoint(goal, service ? 6 : goalLength / 2));
  if (service) {
    let stopOffset = goalLength / 2;
    if (car.kind === "bus") {
      const busStop = BUS_STOPS.find(
        (stop) => goal.a.id === stop.from && goal.b.id === stop.to,
      );
      if (busStop) {
        stopOffset =
          Math.abs(goal.a.x - goal.b.x) > 0.001
            ? Math.abs(goal.a.x - busStop.curb[0])
            : Math.abs(goal.a.z - busStop.curb[1]);
      }
    }
    const clampedStop = Math.max(8, Math.min(goalLength - 8, stopOffset));
    car.plan.push(lanePoint(goal, clampedStop, grid.berth));
  }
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
    if (isPerimeterCornerNode(n)) continue;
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
  context?: RouteContext,
  traffic: readonly RoadBody[] = [],
  recoverySpeedLimit?: number,
): number {
  if (car.dwell > 0) {
    car.dwell -= dt;
    return -1;
  }
  if (!car.plan.length) plan(car, context);
  const point = car.plan[0],
    d = distance(point, car);
  const yaw = Math.atan2(car.z - point.z, point.x - car.x);
  const angle = Math.atan2(Math.sin(yaw - car.yaw), Math.cos(yaw - car.yaw));
  car.turn = Math.max(-0.48, Math.min(0.48, angle * 2));
  const service = car.kind === "bus" || car.kind === "van";
  if (car.plan.length === 1 && service) gap = Math.min(gap, d);
  const speedLimit =
    car.kind === "bicycle" ? 3.6 : d < 5 && car.plan.length > 1 ? 3.9 : 6.8;
  const speed = Math.min(speedLimit, Math.sqrt(7 * gap));
  car.brake = speed < car.speed || gap < 0.1;
  car.speed += Math.max(-dt * 5, Math.min(dt * 2.6, speed - car.speed));
  if (recoverySpeedLimit !== undefined)
    car.speed = Math.min(car.speed, recoverySpeedLimit);
  const move = Math.min(gap, d, car.speed * dt);
  const nextYaw = car.yaw + angle * Math.min(1, dt * 10);
  _probeBody.kind = car.kind;
  _probeBody.x = car.x + move * Math.cos(yaw);
  _probeBody.z = car.z - move * Math.sin(yaw);
  _probeBody.yaw = nextYaw;
  if (bikes.length) {
    const blockedByBike = bikes.some((bike) => {
      if (!intersectsBike(_probeBody, bike)) return false;
      if (intersectsBike(car, bike)) {
        const currDistSq = (car.x - bike.x) ** 2 + (car.z - bike.z) ** 2;
        const nextDistSq =
          (_probeBody.x - bike.x) ** 2 + (_probeBody.z - bike.z) ** 2;
        if (nextDistSq > currDistSq + 1e-6) return false;
      }
      return true;
    });
    if (blockedByBike) {
      car.speed = 0;
      car.brake = true;
      return -2;
    }
  }
  const findTrafficBlocker = () =>
    traffic.findIndex((other) => {
      if (other === car || !intersectsBike(_probeBody, other)) return false;
      // If already touching/overlapping (e.g. rear-end after a turn), allow the
      // lead car to pull away instead of permanently locking both vehicles.
      if (intersectsBike(car, other)) {
        const currDistSq = (car.x - other.x) ** 2 + (car.z - other.z) ** 2;
        const nextDistSq =
          (_probeBody.x - other.x) ** 2 + (_probeBody.z - other.z) ** 2;
        if (nextDistSq > currDistSq + 1e-6) return false;
      }
      return true;
    });

  let appliedYaw = nextYaw;
  let trafficBlocker = findTrafficBlocker();
  if (trafficBlocker >= 0) {
    // If rotating the rear bumper during a tight turn clips a trailing car,
    // keep the current heading while translating toward the waypoint so the
    // car clears the gap cleanly without swinging its tail into the blocker.
    const blocker = traffic[trafficBlocker];
    const currDistSq = (car.x - blocker.x) ** 2 + (car.z - blocker.z) ** 2;
    const nextDistSq =
      (_probeBody.x - blocker.x) ** 2 + (_probeBody.z - blocker.z) ** 2;
    if (nextDistSq > currDistSq + 1e-6) {
      _probeBody.yaw = car.yaw;
      if (findTrafficBlocker() < 0) {
        trafficBlocker = -1;
        appliedYaw = car.yaw;
      }
    }
    // If still nose-to-nose in a deadlock recovery window, smoothly steer
    // slightly right to pass around the blocker without overlapping or teleporting.
    if (trafficBlocker >= 0 && recoverySpeedLimit !== undefined && move > 0) {
      for (const steer of [-0.45, -0.85, 0.45]) {
        const evadeYaw = car.yaw + steer;
        _probeBody.x = car.x + move * Math.cos(evadeYaw);
        _probeBody.z = car.z - move * Math.sin(evadeYaw);
        _probeBody.yaw = car.yaw + steer * Math.min(1, dt * 4);
        if (findTrafficBlocker() < 0) {
          trafficBlocker = -1;
          appliedYaw = _probeBody.yaw;
          break;
        }
      }
    }
  }
  if (trafficBlocker >= 0) {
    car.speed = 0;
    car.brake = true;
    return trafficBlocker;
  }
  // Tail clearance and evasive steering can change the tested pose.
  if (
    appliedYaw !== nextYaw &&
    bikes.some((bike) => intersectsBike(_probeBody, bike))
  ) {
    car.speed = 0;
    car.brake = true;
    return -2;
  }
  car.x = _probeBody.x;
  car.z = _probeBody.z;
  car.travel += move;
  car.yaw = appliedYaw;
  if (distance(car, point) < 0.00001) {
    car.plan.shift();
    if (!car.plan.length && service) {
      car.dwell = 4;
      car.speed = 0;
      car.station = true;
      car.brake = true;
    }
  } else car.station = false;
  return -1;
}

type Vehicle = Point & {
  yaw: number;
  kind?: string;
  speed?: number;
  blockedFor?: number;
  plan?: readonly Point[];
};

export function exitBlockerIndex(
  lane: Lane,
  fleet: readonly Vehicle[],
  car: Vehicle,
): number {
  const dx = Math.sign(lane.b.x - lane.a.x),
    dz = Math.sign(lane.b.z - lane.a.z);
  const requiredClearance = stopLine + vehicleHalfLength(car.kind) * 2 + 0.5;
  return fleet.findIndex((other) => {
    if (car === other) return false;
    const x = other.x - lane.a.x,
      z = other.z - lane.a.z;
    const along = x * dx + z * dz;
    return (
      (other.speed ?? 0) < 1.0 &&
      along > 0 &&
      along < requiredClearance &&
      Math.abs(z * dx - x * dz - grid.radius / 2) < 1.55
    );
  });
}

export function rerouteAtJunction(
  car: RoutableVehicle,
  incoming: Lane,
  outgoing: Lane,
  context: RouteContext,
  options?: {
    forceDetour?: boolean;
    prefix?: Point[];
    traffic?: readonly Vehicle[];
  },
): boolean {
  const forceDetour = options?.forceDetour ?? false;
  const prefix = options?.prefix ?? [];
  const traffic = options?.traffic;

  let candidate: Lane[] | null = null;
  let nextGoal = car.goal;

  try {
    const direct = findLaneRoute(incoming, car.goal, context, car);
    if (direct.length >= 2 && direct[1] !== outgoing) {
      const currentRoute = [
        incoming,
        ...findLaneRoute(outgoing, car.goal, context, car),
      ];
      const currentCost = laneRouteCost(currentRoute, context, car);
      const candidateCost = laneRouteCost(direct, context, car);
      if (forceDetour || candidateCost <= currentCost * 0.8) {
        candidate = direct;
      }
    }
  } catch {
    // Fall through to open-branch / alternate-goal search below
  }

  // Deadlock / complete-block fallback: pick the clearest valid branch at this
  // junction (and update goal to a clear street when patrolling).
  if (!candidate && forceDetour) {
    const alternatives = lanes
      .filter(
        (l) =>
          l.a === incoming.b &&
          l.b !== incoming.a &&
          l !== outgoing &&
          (!traffic ||
            exitBlockerIndex(l, traffic, car as unknown as Vehicle) < 0),
      )
      .sort((a, b) => laneCost(a, context, car) - laneCost(b, context, car));

    const branch = alternatives[0];
    if (branch) {
      const alternateGoals = streets
        .filter((s) => s !== incoming && s !== outgoing)
        .sort((a, b) => laneCost(a, context, car) - laneCost(b, context, car));
      for (const altGoal of [car.goal, ...alternateGoals]) {
        try {
          const rest = findLaneRoute(branch, altGoal, context, car);
          candidate = [incoming, ...rest];
          nextGoal = altGoal;
          break;
        } catch {
          // Try next reachable street
        }
      }
    }
  }

  if (!candidate || candidate.length < 2) return false;
  car.goal = nextGoal;
  car.plan.length = 0;
  for (let i = 0; i < prefix.length; i++) car.plan.push(prefix[i]);
  trace(car, candidate);
  if (prefix.length === 0 && car.blockedFor !== undefined) car.blockedFor = 0;
  if (car.rerouteCooldown !== undefined) car.rerouteCooldown = 3.5;
  if (prefix.length === 0 && car.junctionWaitSince !== undefined)
    car.junctionWaitSince = Infinity;
  return true;
}

export function rerouteBlockedVehicle(
  car: RoutableVehicle,
  context: RouteContext,
  options?: { forceDetour?: boolean; traffic?: readonly Vehicle[] },
): boolean {
  if (!car.plan.length) return false;
  for (let index = 0; index < car.plan.length; index++) {
    const approach = approaches.get(car.plan[index]);
    if (!approach) continue;
    return rerouteAtJunction(
      car,
      approach.incoming,
      approach.outgoing,
      context,
      {
        forceDetour: options?.forceDetour,
        prefix: index > 0 ? car.plan.slice(0, index) : undefined,
        traffic: options?.traffic,
      },
    );
  }
  return false;
}

function intersectionConflictIndex(
  incoming: Lane,
  outgoing: Lane,
  fleet: readonly Vehicle[],
  car: Vehicle,
): number {
  const ax = Math.sign(incoming.b.x - incoming.a.x);
  const az = Math.sign(incoming.b.z - incoming.a.z);
  const bx = Math.sign(outgoing.b.x - outgoing.a.x);
  const bz = Math.sign(outgoing.b.z - outgoing.a.z);
  const dot = ax * bx + az * bz;
  const cross = ax * bz - az * bx;
  const isLeftOrUTurn = dot < -0.5 || (Math.abs(dot) < 0.5 && cross < 0);
  const node = incoming.b;
  const carIndex = fleet.indexOf(car);
  const carWait = car.blockedFor ?? 0;

  const isLeftTurn = (approach: { incoming: Lane; outgoing: Lane }) => {
    const approachX = Math.sign(approach.incoming.b.x - approach.incoming.a.x);
    const approachZ = Math.sign(approach.incoming.b.z - approach.incoming.a.z);
    const exitX = Math.sign(approach.outgoing.b.x - approach.outgoing.a.x);
    const exitZ = Math.sign(approach.outgoing.b.z - approach.outgoing.a.z);
    const turnDot = approachX * exitX + approachZ * exitZ;
    const turnCross = approachX * exitZ - approachZ * exitX;
    return turnDot < -0.5 || (Math.abs(turnDot) < 0.5 && turnCross < 0);
  };

  const shouldYieldByTieBreak = (
    other: Vehicle,
    otherIndex: number,
    carDistance: number,
    otherDistance: number,
  ) => {
    if (carDistance < otherDistance - 0.15) return false;
    if (otherDistance < carDistance - 0.15) return true;
    const otherWait = other.blockedFor ?? 0;
    if (carWait > otherWait + 0.01) return false;
    if (otherWait > carWait + 0.01) return true;
    return carIndex > otherIndex;
  };

  for (let i = 0; i < fleet.length; i++) {
    const other = fleet[i];
    if (other === car) continue;
    const ox = other.x - node.x;
    const oz = other.z - node.z;
    const distToNode = Math.hypot(ox, oz);
    if (distToNode > grid.crossing + 10.5) continue;

    const otherDirX = Math.cos(other.yaw);
    const otherDirZ = -Math.sin(other.yaw);
    const headingDot = ax * otherDirX + az * otherDirZ;
    const movingAwayFromNode = ox * otherDirX + oz * otherDirZ > 0;
    if (movingAwayFromNode && distToNode > grid.crossing * 0.85) continue;

    const otherTurnPoint = other.plan?.find((point) => approaches.has(point));
    const otherApproach = otherTurnPoint
      ? approaches.get(otherTurnPoint)
      : undefined;
    const otherIsLeftOrUTurn =
      otherApproach !== undefined && isLeftTurn(otherApproach);
    const needsTieBreak =
      (isLeftOrUTurn && otherIsLeftOrUTurn) || (other.speed ?? 0) < 0.35;

    // Yield to any vehicle already turning, crossing, or committed to a left turn inside the box
    if (
      distToNode < grid.crossing + 1.5 &&
      (Math.abs(headingDot) < 0.85 || (otherIsLeftOrUTurn && headingDot < -0.7))
    ) {
      if (
        !needsTieBreak ||
        shouldYieldByTieBreak(other, i, distance(car, node), distToNode)
      )
        return i;
    }

    // Left-turning / U-turning vehicle yields to oncoming traffic approaching or inside the box
    if (isLeftOrUTurn && headingDot < -0.7) {
      const oncomingAlong = ox * ax + oz * az;
      if (
        oncomingAlong > -grid.crossing &&
        oncomingAlong < grid.crossing + 10.5
      ) {
        if (
          !needsTieBreak ||
          shouldYieldByTieBreak(other, i, distance(car, node), distToNode)
        )
          return i;
      }
    }
  }
  return -1;
}

export function junctionGap(
  car: Driver,
  dt: number,
  traffic: readonly Vehicle[],
  context?: RouteContext,
) {
  void dt;
  car.waitForIndex = -1;
  if (car.dwell > 0) return 0;
  if (!car.plan.length) plan(car, context);
  const approach = approaches.get(car.plan[0]);
  if (!approach) return Infinity;
  const { incoming, outgoing } = approach;
  const stopPoint = lanePoint(
    incoming,
    distance(incoming.a, incoming.b) - stopLine,
  );
  const axisX = Math.sign(incoming.b.x - incoming.a.x);
  const axisZ = Math.sign(incoming.b.z - incoming.a.z);
  // Signed distance keeps a yielding car at the stop line. Euclidean distance
  // grows again after it creeps past the line and lets both cars enter the box.
  const left = Math.max(
    0,
    (stopPoint.x - car.x) * axisX + (stopPoint.z - car.z) * axisZ,
  );
  const forward = distance(car, incoming.b);
  if (forward < stopLine - 0.001 || left > 12) {
    return Infinity;
  }
  const exitBlocker = exitBlockerIndex(outgoing, traffic, car);
  const blockerIndex =
    exitBlocker >= 0
      ? exitBlocker
      : intersectionConflictIndex(incoming, outgoing, traffic, car);
  if (blockerIndex < 0) {
    return Infinity;
  }
  car.waitForIndex = blockerIndex;
  return Math.max(0, left - 0.001);
}
