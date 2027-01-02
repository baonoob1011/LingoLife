import { isDriverOutside, updateDriverEncounter } from "./driverEncounter";
import { cab } from "./ride";
import { bikeBlocked, intersectsBike, type RoadBody } from "./bikeCollision";
import { redAt, stopLine } from "./signals";
import { isVf3PassengerCar } from "./vf3Brand";
import {
  drivers,
  advance,
  dynamicLaneEdgeCost,
  findNearestLaneForPose,
  lanePoint,
  type Lane,
  type RouteContext,
  type RouteVehicleState,
  junctionGap,
  rerouteBlockedVehicle,
  signalDistance,
  vehicleHalfLength,
  lanes,
  patrolStreets,
} from "./lanes";
import { configureBusPassengerCount, people, walk } from "./people";
import {
  busStopRuntime,
  syncBusPassengerPositions,
  updateBusTransit,
} from "./busTransit";
import {
  publishVehicleStates,
  registerInitialVehicleApplier,
  vehicleSyncRuntime,
  type ServerVehicleMotion,
} from "./vehicleSyncRuntime";
import { markers } from "./world";
import { grid, nodes, distance, meters, road, sites, type Point } from "./city";
const radius = grid.radius / 2,
  end = grid.width / 2 - grid.crossing,
  straight = 2 * end,
  half = straight + Math.PI * radius;
export const length = half * 2;
export const ahead = (from: number, to: number) =>
  (to - from + length) % length;
export const mapleStops = markers
  .filter((m) => m.objectId.startsWith("ENTRANCE_"))
  .map((m) => {
    const [x, , z] = m.position,
      side = Math.sign(z);
    return {
      id: m.locationId,
      x,
      z: side * grid.pickup,
      side,
      node: (side === 1 ? 0 : half) + end + x * side,
    };
  });
export const stops = [
  ...mapleStops,
  ...sites.map((s) => ({
    id: s.id,
    x: s.curb[0],
    z: s.curb[1],
    side: s.side,
    node: -1,
  })),
];
export function stop(id: string) {
  const result = stops.find((s) => s.id === id);
  if (!result) throw Error("Unknown stop");
  return result;
}

export function pose(node: number, offset = 0) {
  const side = node < half ? 1 : -1;
  const d = node % half;
  const angle = Math.max(0, d - straight) / radius;
  return {
    x: side * (Math.min(straight, d) - end + radius * Math.sin(angle)),
    z: side * (radius * Math.cos(angle) + offset),
    yaw: angle + (side === 1 ? 0 : Math.PI),
  };
}

const taxiStart = half + end - 6.5;
const steeringAngle = (angle: number) =>
  Math.max(-0.48, Math.min(0.48, angle * 2));

export const taxi = {
  node: taxiStart,
  speed: 0,
  travel: 0,
  reverseTravel: 0,
  offset: 0,
  brake: false,
  kind: "taxi",
  ...pose(taxiStart),
  loop: 0,
  turn: 0,
  dwell: 0,
  plan: [] as Point[],
  blockedFor: 0,
  rerouteCooldown: 0,
  junctionWaitSince: Infinity,
  goal: null as Lane | null,
  laneRoute: [] as Lane[],
};
export const fleet = [taxi, ...drivers];
const routeVehicles: RouteVehicleState[] = fleet.map((vehicle) => ({
  vehicle,
  x: vehicle.x,
  z: vehicle.z,
  yaw: vehicle.yaw,
  kind: vehicle.kind,
  speed: vehicle.speed,
  blockedFor: "blockedFor" in vehicle ? vehicle.blockedFor : 0,
  outside: false,
}));
const routeContext: RouteContext = { time: 0, vehicles: routeVehicles };
const waitForVehicle = new Int16Array(fleet.length);
const waitCyclePath = new Int16Array(fleet.length);
const waitCyclePosition = new Int16Array(fleet.length);
const deadlockPriorityUntil = new Float64Array(fleet.length);
const vehicleWaitCandidate = new Uint8Array(fleet.length);
const vehicleObbBlockedFor = new Float64Array(fleet.length);
const stuckRecoveryUntil = new Float64Array(fleet.length);
const stuckRecoveryBlocker = new Int16Array(fleet.length);
const _taxiProbe: RoadBody = { x: 0, z: 0, yaw: 0, kind: "taxi" };
waitForVehicle.fill(-1);
stuckRecoveryBlocker.fill(-1);

const DEADLOCK_PRIORITY_SECONDS = 4.0;
const DEADLOCK_WAIT_SECONDS = 2.5;
const OBB_RECOVERY_WAIT_SECONDS = 3.5;
const OBB_RECOVERY_DURATION_SECONDS = 2.0;
const OBB_RECOVERY_SPEED_LIMIT = 2.6;

function syncRouteContext(time: number) {
  routeContext.time = time;
  for (let index = 0; index < fleet.length; index++) {
    const vehicle = fleet[index];
    const state = routeVehicles[index];
    state.x = vehicle.x;
    state.z = vehicle.z;
    state.yaw = vehicle.yaw;
    state.speed = vehicle.speed;
    state.blockedFor = "blockedFor" in vehicle ? vehicle.blockedFor : 0;
    state.outside = isDriverOutside(index);
  }
}

function vehicleYieldGap(
  vehicle: Point & { yaw: number },
  obstacle: Point,
  width: number,
  space: number,
) {
  const dx = obstacle.x - vehicle.x;
  const dz = obstacle.z - vehicle.z;
  const forward = dx * Math.cos(vehicle.yaw) - dz * Math.sin(vehicle.yaw);
  const side = Math.abs(
    dx * Math.sin(vehicle.yaw) + dz * Math.cos(vehicle.yaw),
  );
  return forward > 0 && side < width ? Math.max(0, forward - space) : Infinity;
}

function fleetVehicleYieldGap(
  vehicle: Point & { yaw: number },
  obstacle: Point & { yaw: number },
  spacing: number,
) {
  const headingDot = Math.cos(vehicle.yaw - obstacle.yaw);
  const halfWidth = headingDot > 0.5 ? 1.45 : headingDot < -0.5 ? 1.25 : 1.98;
  const dx = obstacle.x - vehicle.x;
  const dz = obstacle.z - vehicle.z;
  const forward = dx * Math.cos(vehicle.yaw) - dz * Math.sin(vehicle.yaw);
  if (headingDot < -0.5 && forward >= spacing + 3) return Infinity;
  return vehicleYieldGap(vehicle, obstacle, halfWidth, spacing);
}

function isNearIntersection(vehicle: Point): boolean {
  return nodes.some(
    (node) =>
      Math.hypot(vehicle.x - node.x, vehicle.z - node.z) < grid.crossing + 1.2,
  );
}

function vehicleObbBlockerIndex(pose: RoadBody, self: RoadBody): number {
  for (let index = 0; index < fleet.length; index++) {
    const other = fleet[index];
    if (other !== self && intersectsBike(pose, other)) return index;
  }
  return -1;
}

// Reverse along a cubic with tangents matching the initial and final headings.
type ReverseTurn = {
  lane: Lane;
  x: number;
  z: number;
  heading: number;
  slope: number;
  width: number;
  length: number;
  progress: number;
  speed: number;
};

const laneReturns = new Map<(typeof drivers)[number], ReverseTurn>();
const opposingWait = new Float64Array(fleet.length);
const syncProbe = { x: 0, z: 0, yaw: 0, kind: "" };
const returnProbe = { x: 0, z: 0, yaw: 0, kind: "" };
const REVERSE_SPEED = 1.8;
const REVERSE_ACCELERATION = 1.4;

function returnToLane(
  driver: (typeof drivers)[number],
  fleetIndex: number,
  dt: number,
  player: Point,
  bikes: readonly RoadBody[],
) {
  let turn = laneReturns.get(driver);
  if (!turn) {
    if (opposingWait[fleetIndex] < DEADLOCK_WAIT_SECONDS) return false;
    const lane = findNearestLaneForPose(driver.x, driver.z, driver.yaw);
    const heading = Math.atan2(lane.a.z - lane.b.z, lane.b.x - lane.a.x);
    if (Math.cos(driver.yaw - heading) < 0.98) return false;
    const side =
      (driver.x - lane.a.x) * Math.sin(heading) +
      (driver.z - lane.a.z) * Math.cos(heading);
    if (side >= 0 || side < -grid.radius) return false;
    const angle = Math.atan2(
      Math.sin(driver.yaw - heading),
      Math.cos(driver.yaw - heading),
    );
    const width = radius - side;
    const length = Math.sqrt(6 * width * (driver.kind === "bus" ? 5 : 3.5));
    // Never back beyond the road segment into an unverified junction.
    const room =
      (driver.x - lane.a.x) * Math.cos(heading) -
      (driver.z - lane.a.z) * Math.sin(heading);
    if (
      room < length + vehicleHalfLength(driver.kind) &&
      !isNearIntersection(driver)
    )
      return false;
    turn = {
      lane,
      x: driver.x,
      z: driver.z,
      heading: driver.yaw - angle,
      slope: Math.tan(angle),
      width,
      length,
      progress: 0,
      speed: 0,
    };
    laneReturns.set(driver, turn);
  }
  const { lane, width, length, slope, progress } = turn;
  const dx = Math.sign(lane.b.x - lane.a.x);
  const dz = Math.sign(lane.b.z - lane.a.z);
  const remaining = (1 - progress) * length;
  const speed = Math.min(
    REVERSE_SPEED,
    turn.speed + REVERSE_ACCELERATION * dt,
    Math.sqrt(2 * REVERSE_ACCELERATION * remaining),
  );
  const t = Math.min(1, progress + (speed * dt) / length);
  const lateral =
    width * t * t * (3 - 2 * t) + slope * length * t * (1 - t) ** 2;
  const tangent =
    (6 * width * t * (1 - t)) / length + slope * (1 - t) * (1 - 3 * t);
  returnProbe.kind = driver.kind;
  returnProbe.yaw = turn.heading + Math.atan(tangent);
  returnProbe.x = turn.x - dx * length * t - dz * lateral;
  returnProbe.z = turn.z - dz * length * t + dx * lateral;
  driver.speed = 0;
  driver.brake = true;
  if (
    vehicleObbBlockerIndex(returnProbe, driver) >= 0 ||
    bikes.some((bike) => intersectsBike(returnProbe, bike)) ||
    overlaps(returnProbe, player.x, player.z, 0.5) ||
    people.some((p) => !p.riding && overlaps(returnProbe, p.x, p.z, 0.5))
  ) {
    turn.speed = 0;
    return true;
  }
  const moved = distance(driver, returnProbe);
  const wheelbase = driver.kind === "bus" ? 3.2 : 2.1;
  const steer = Math.atan2((driver.yaw - returnProbe.yaw) * wheelbase, moved);
  driver.turn = Math.max(-0.48, Math.min(0.48, steer));
  driver.travel += moved;
  driver.reverseTravel += moved;
  driver.yaw = returnProbe.yaw;
  turn.progress = t;
  turn.speed = speed;
  driver.x = returnProbe.x;
  driver.z = returnProbe.z;
  if (t === 1) {
    driver.turn = 0;
    laneReturns.delete(driver);
    driver.goal = lane;
    driver.plan.length = 0;
    if (driver.kind === "bus" && driver.trip > 0) driver.trip--;
    driver.blockedFor = 0;
  }
  return true;
}

function recordVehicleObbStall(
  vehicleIndex: number,
  blockerIndex: number,
  dt: number,
  time: number,
  eligible: boolean,
): void {
  if (time < stuckRecoveryUntil[vehicleIndex]) return;
  if (blockerIndex < 0 || !eligible) {
    vehicleObbBlockedFor[vehicleIndex] = 0;
    stuckRecoveryBlocker[vehicleIndex] = -1;
    return;
  }

  vehicleObbBlockedFor[vehicleIndex] += dt;
  stuckRecoveryBlocker[vehicleIndex] = blockerIndex;
  if (vehicleObbBlockedFor[vehicleIndex] >= OBB_RECOVERY_WAIT_SECONDS) {
    stuckRecoveryUntil[vehicleIndex] = time + OBB_RECOVERY_DURATION_SECONDS;
    vehicleObbBlockedFor[vehicleIndex] = 0;
  }
}
let route: Point[] | null = null;
let routeDestination: string | null = null;
let trip = 0;
function cruise() {
  // A restored taxi may already be turning or travelling north/south.
  // Continue through the junction instead of targeting a stop line behind it.
  const nearest = findNearestLaneForPose(taxi.x, taxi.z, taxi.yaw);
  const dx = Math.sign(nearest.b.x - nearest.a.x);
  const dz = Math.sign(nearest.b.z - nearest.a.z);
  const remaining = (nearest.b.x - taxi.x) * dx + (nearest.b.z - taxi.z) * dz;
  const goal =
    remaining < grid.crossing + 1.2
      ? (lanes.find(
          (lane) =>
            lane.a === nearest.b &&
            (lane.b.x - lane.a.x) * dx + (lane.b.z - lane.a.z) * dz > 0,
        ) ?? nearest)
      : nearest;
  const next = patrolStreets(goal, trip++, taxi.plan, routeContext, taxi);
  if (goal !== nearest) taxi.plan.unshift(lanePoint(goal, 1));
  taxi.goal = next.goal;
  taxi.laneRoute = next.route;
}

// The curb router starts on a horizontal street. Finish a turn or a
// north/south connector before switching from patrol to a passenger route.
function pickupRoute(
  destination: ReturnType<typeof stop>,
  context: RouteContext,
) {
  const prefix: Point[] = [taxi];
  for (const next of taxi.plan) {
    const from = prefix.at(-1)!;
    if (Math.abs(next.z - from.z) < 0.001 && Math.abs(next.x - from.x) > 1) {
      const yaw = next.x > from.x ? 0 : Math.PI;
      return [
        ...prefix,
        ...road({ ...from, yaw }, destination, (a, b) =>
          dynamicLaneEdgeCost(a, b, context, taxi),
        ).slice(1),
      ];
    }
    prefix.push(next);
  }
  return road(taxi, destination, (a, b) =>
    dynamicLaneEdgeCost(a, b, context, taxi),
  );
}

export function dispatchCity(id: string) {
  const destination = stop(id);
  const points = pickupRoute(destination, routeContext);
  route = taxi.plan = points.slice(1);
  routeDestination = id;
  taxi.goal = null;
  taxi.laneRoute.length = 0;
  taxi.blockedFor = 0;
  return taxi.travel + meters(points);
}

export function releaseCity() {
  route = null;
  routeDestination = null;
  taxi.plan.length = 0;
  taxi.goal = null;
  taxi.blockedFor = 0;
}

function clearance(
  heading = taxi.yaw,
  time = routeContext.time,
  ignoredVehicleIndex = -1,
) {
  let free = Infinity;
  let blockerIndex = -1;
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  const taxiHalf = vehicleHalfLength(taxi.kind);
  const hasDeadlockPriority = time < deadlockPriorityUntil[0];
  for (let i = 0; i < drivers.length; i++) {
    const other = drivers[i];
    if (i + 1 === ignoredVehicleIndex) continue;
    if (
      hasDeadlockPriority &&
      Math.cos(heading - other.yaw) < 0.75 &&
      !isDriverOutside(i + 1)
    ) {
      continue;
    }
    const dx = other.x - taxi.x;
    const dz = other.z - taxi.z;
    const ahead = dx * c - dz * s;
    const headingDot = Math.cos(heading - other.yaw);
    const halfWidth = headingDot > 0.5 ? 1.45 : headingDot < -0.5 ? 1.25 : 1.98;
    const space = taxiHalf + vehicleHalfLength(other.kind) + 0.85;
    if (
      ahead > 0 &&
      Math.abs(dx * s + dz * c) < halfWidth &&
      !(headingDot < -0.5 && ahead >= space + 3)
    ) {
      const g = Math.max(0, ahead - space);
      if (g < free) {
        free = g;
        blockerIndex = i + 1;
      }
    }
  }
  waitForVehicle[0] = free < 0.5 ? blockerIndex : -1;
  return free;
}

const REROUTE_BLOCKED_SECONDS = 4;
const REROUTE_COOLDOWN_SECONDS = 3.5;
const REROUTE_HYSTERESIS = 0.8;

function routeDistance(points: readonly Point[]) {
  let total = 0;
  for (let index = 1; index < points.length; index++)
    total += distance(points[index - 1], points[index]);
  return total;
}

function routeIsDifferent(
  current: readonly Point[],
  candidate: readonly Point[],
) {
  if (current.length !== candidate.length) return true;
  for (let index = 0; index < current.length; index++) {
    if (distance(current[index], candidate[index]) > 0.5) return true;
  }
  return false;
}

function taxiIntersectionGap(
  heading: number,
  time: number,
  ignoreJunctionConflict = false,
): number {
  let gap = Infinity;
  let blockerIndex = -1;

  // When cruising with a lane-graph plan, reuse full junctionGap (exit + conflict check)
  const hasDeadlockPriority =
    ignoreJunctionConflict || time < deadlockPriorityUntil[0];
  if (!hasDeadlockPriority && !route && taxi.goal) {
    const jGap = junctionGap(
      taxi as unknown as (typeof drivers)[number],
      0,
      fleet,
      routeContext,
    );
    if (jGap < gap) {
      gap = jGap;
      blockerIndex =
        (taxi as unknown as (typeof drivers)[number]).waitForIndex ?? -1;
    }
  }

  // Also guard any upcoming intersection box (works for both dispatchCity and patrol)
  const dirX = Math.cos(heading);
  const dirZ = -Math.sin(heading);
  if (!hasDeadlockPriority) {
    for (const node of nodes) {
      const dx = node.x - taxi.x;
      const dz = node.z - taxi.z;
      const along = dx * dirX + dz * dirZ;
      const lateral = Math.abs(dz * dirX - dx * dirZ);
      if (
        lateral >= grid.radius ||
        along < stopLine - 0.001 ||
        along > stopLine + 12
      ) {
        continue;
      }
      for (let i = 0; i < drivers.length; i++) {
        const other = drivers[i];
        const distToNode = Math.hypot(other.x - node.x, other.z - node.z);
        if (distToNode > grid.crossing + 1.2) continue;
        const otherDirX = Math.cos(other.yaw);
        const otherDirZ = -Math.sin(other.yaw);
        const headingDot = dirX * otherDirX + dirZ * otherDirZ;
        if (
          Math.abs(headingDot) < 0.85 ||
          (headingDot < -0.7 && other.speed < 2.2)
        ) {
          const stopDist = Math.max(0, along - stopLine);
          if (stopDist < gap) {
            gap = stopDist;
            blockerIndex = i + 1;
          }
          break;
        }
      }
    }
  }

  if (Number.isFinite(gap) && gap < 0.5 && blockerIndex >= 0) {
    waitForVehicle[0] = blockerIndex;
  }
  return gap;
}

function rerouteTaxi(time: number, points: Point[], forceDetour = false) {
  if (
    !forceDetour &&
    (taxi.blockedFor < REROUTE_BLOCKED_SECONDS || taxi.rerouteCooldown > 0)
  )
    return false;

  if (routeDestination) {
    const candidate = pickupRoute(stop(routeDestination), routeContext);
    const candidatePoints = candidate.slice(1);
    const currentPoints = [taxi, ...points];
    const currentCost = routeDistance(currentPoints) + 35 + taxi.blockedFor * 5;
    const candidateCost = routeDistance(candidate);
    if (
      routeIsDifferent(points, candidatePoints) &&
      (forceDetour || candidateCost < currentCost * REROUTE_HYSTERESIS)
    ) {
      route = taxi.plan = candidatePoints;
      taxi.blockedFor = 0;
      taxi.rerouteCooldown = REROUTE_COOLDOWN_SECONDS;
      return true;
    }
  } else if (taxi.goal) {
    if (
      rerouteBlockedVehicle(
        taxi as typeof taxi & { goal: Lane },
        routeContext,
        { forceDetour, traffic: fleet },
      )
    ) {
      return true;
    }
  }

  taxi.rerouteCooldown = REROUTE_COOLDOWN_SECONDS;
  void time;
  return false;
}

const TAXI_BACKOFF_METRES = 1;

let taxiBackoff = 0;

function driveCity(
  time: number,
  dt: number,
  x: number,
  z: number,
  passenger: boolean,
  target: number | null,
  bikes: readonly RoadBody[],
) {
  if (taxiBackoff > 0 && !passenger && !route && target === null) {
    const move = Math.min(taxiBackoff, REVERSE_SPEED * dt);
    const probe = {
      ...taxi,
      x: taxi.x - Math.cos(taxi.yaw) * move,
      z: taxi.z + Math.sin(taxi.yaw) * move,
    };
    if (
      vehicleObbBlockerIndex(probe, taxi) < 0 &&
      !bikeBlocked(probe, bikes) &&
      !overlaps(probe, x, z, 0.5) &&
      !people.some((p) => !p.riding && overlaps(probe, p.x, p.z, 0.5))
    ) {
      taxi.x = probe.x;
      taxi.z = probe.z;
      taxiBackoff -= move;
      taxi.reverseTravel += move;
      taxi.travel += move;
      taxi.blockedFor = 0;
      taxi.speed = 0;
      taxi.brake = true;
      return;
    }
  }
  taxiBackoff = 0;
  const points = route ?? taxi.plan;
  const recoveryActive = time < stuckRecoveryUntil[0];
  const recoveryBlocker = recoveryActive ? stuckRecoveryBlocker[0] : -1;
  const point = points[0];
  if (!point) {
    taxi.brake = true;
    taxi.speed = 0;
    return;
  }
  taxi.rerouteCooldown = Math.max(0, taxi.rerouteCooldown - dt);
  const left = target === null ? Infinity : target - taxi.travel;
  const gap = distance(taxi, point);
  // Use the actual route leg even while the body is rotating.
  const yaw = Math.atan2(taxi.z - point.z, point.x - taxi.x);
  const playerForward =
    (x - taxi.x) * Math.cos(yaw) - (z - taxi.z) * Math.sin(yaw);
  const playerSide =
    (x - taxi.x) * Math.sin(yaw) + (z - taxi.z) * Math.cos(yaw);
  const playerGap =
    !passenger && playerForward > 0 && Math.abs(playerSide) < 1.5
      ? Math.max(0, playerForward - 2.65)
      : Infinity;
  const lightGap = signalDistance({ x: taxi.x, z: taxi.z, yaw }, time);
  const clearGap = clearance(yaw, time, recoveryBlocker);
  const juncGap = taxiIntersectionGap(yaw, time);
  const available = Math.min(
    playerGap,
    lightGap,
    clearGap,
    juncGap,
    Math.max(0, left),
  );
  const playerBlocked = playerGap < 0.25;
  const signalBlocked = Number.isFinite(lightGap) && lightGap < 0.25;
  if (
    taxi.speed < 0.2 &&
    available < 0.25 &&
    left > 0.25 &&
    !signalBlocked &&
    !playerBlocked &&
    (clearGap < 0.25 || juncGap < 0.25) &&
    isNearIntersection(taxi)
  ) {
    vehicleWaitCandidate[0] = 1;
    taxi.blockedFor += dt;
    rerouteTaxi(time, points);
  } else if (taxi.speed > 0.25) {
    taxi.blockedFor = 0;
  }
  const desired = Math.min(
    recoveryActive ? OBB_RECOVERY_SPEED_LIMIT : Infinity,
    gap < 4 ? 4 : 10,
    Math.sqrt(8 * available),
  );
  taxi.brake = desired < taxi.speed || available < 0.1;
  taxi.speed += Math.max(-dt * 5, Math.min(dt * 3, desired - taxi.speed));
  const d = Math.min(available, gap, taxi.speed * dt);
  if (!d && gap > 0.001) {
    taxi.speed = 0;
    taxi.brake = true;
    return;
  }

  const p = {
    ...taxi,
    yaw,
    x: taxi.x + Math.cos(yaw) * d,
    z: taxi.z - Math.sin(yaw) * d,
  };
  const turnAngle = Math.atan2(
    Math.sin(yaw - taxi.yaw),
    Math.cos(yaw - taxi.yaw),
  );
  taxi.turn = steeringAngle(turnAngle);
  const bodyYaw =
    route && points.length === 1 && gap - d < 0.00001
      ? Math.cos(yaw) > 0
        ? 0
        : Math.PI
      : taxi.yaw + turnAngle * Math.min(1, dt * 11);
  _taxiProbe.kind = taxi.kind;
  _taxiProbe.x = p.x;
  _taxiProbe.z = p.z;
  _taxiProbe.yaw = bodyYaw;
  const vehicleBlocker = vehicleObbBlockerIndex(_taxiProbe, taxi);
  const playerCollision = !passenger && overlaps(p, x, z);
  const pedestrianCollision = people.some(
    (person) => !person.riding && overlaps(p, person.x, person.z),
  );
  if (
    bikeBlocked(_taxiProbe, bikes) ||
    vehicleBlocker >= 0 ||
    playerCollision ||
    pedestrianCollision
  ) {
    taxi.speed = 0;
    taxi.brake = true;
    if (!signalBlocked && !playerBlocked && !pedestrianCollision)
      taxi.blockedFor += dt;
    const recoveryEligible =
      vehicleBlocker >= 0 &&
      !signalBlocked &&
      !playerBlocked &&
      !pedestrianCollision &&
      !isDriverOutside(vehicleBlocker) &&
      isNearIntersection(taxi);
    if (recoveryEligible) vehicleWaitCandidate[0] = 1;
    if (
      recoveryEligible &&
      !passenger &&
      !route &&
      target === null &&
      cab.phase === "CRUISING" &&
      taxi.blockedFor >= DEADLOCK_WAIT_SECONDS
    )
      taxiBackoff = TAXI_BACKOFF_METRES;
    recordVehicleObbStall(0, vehicleBlocker, dt, time, recoveryEligible);
    rerouteTaxi(time, points);
    return;
  }
  recordVehicleObbStall(0, -1, dt, time, false);
  taxi.travel += d;
  taxi.x = p.x;
  taxi.z = p.z;
  taxi.yaw = bodyYaw;
  if (d > 0.05) taxi.blockedFor = 0;
  if (gap - d < 0.00001) {
    points.shift();
    if (route && !points.length) {
      taxi.speed = 0;
    }
  }
}
export const signals = [end + end, half + end + end];
export function overlaps(
  car: Pick<typeof taxi, "x" | "z" | "yaw"> & { kind: string },
  x: number,
  z: number,
  margin = 0.28,
) {
  const c = Math.cos(car.yaw),
    s = Math.sin(car.yaw),
    dx = x - car.x,
    dz = z - car.z;
  const halfLen =
    car.kind === "bus"
      ? vehicleHalfLength(car.kind)
      : isVf3PassengerCar(car.kind)
        ? 1.62
        : 2.1;
  const halfWid =
    car.kind === "bus" ? 1.2 : isVf3PassengerCar(car.kind) ? 0.86 : 0.99;
  return (
    Math.abs(dx * c - dz * s) < halfLen + margin &&
    Math.abs(dx * s + dz * c) < halfWid + margin
  );
}
export const free = (x: number, z: number) =>
  !fleet.some((c) => overlaps(c, x, z)) &&
  !people.some((p) => !p.riding && Math.hypot(x - p.x, z - p.z) < 0.57);
const VEHICLE_SYNC_PUBLISH_INTERVAL_SECONDS = 0.2;
let lastVehiclePublishTime = -Infinity;
const vehiclePublishBuffer: ServerVehicleMotion[] = fleet.map((v, index) => ({
  index,
  code: "",
  kind: v.kind,
  x: v.x,
  z: v.z,
  yaw: v.yaw,
  speed: v.speed,
  brake: v.brake,
  turn: v.turn,
  station: "station" in v ? Boolean(v.station) : false,
  doorOpen: 0,
}));

registerInitialVehicleApplier((vehicles) => {
  taxiBackoff = 0;
  laneReturns.clear();
  opposingWait.fill(0);
  for (const sample of vehicles) {
    const targetVehicle = fleet[sample.index];
    if (!targetVehicle) continue;
    targetVehicle.x = sample.x;
    targetVehicle.z = sample.z;
    targetVehicle.yaw = sample.yaw;
    targetVehicle.speed = sample.speed;
    targetVehicle.brake = sample.brake;
    targetVehicle.turn = sample.turn;
    if ("station" in targetVehicle) {
      targetVehicle.station = sample.station;
    }
    if (sample.index === 0) {
      taxi.plan.length = 0;
      taxi.goal = findNearestLaneForPose(sample.x, sample.z, sample.yaw);
    } else {
      const driver = drivers[sample.index - 1];
      if (driver) {
        driver.plan.length = 0;
        driver.goal = findNearestLaneForPose(sample.x, sample.z, sample.yaw);
        driver.blockedFor = 0;
        driver.dwell = 0;
      }
    }
    if (targetVehicle.kind === "bus") {
      busStopRuntime.doorOpenProgress = sample.doorOpen;
    }
  }
  syncBusPassengerPositions();
});

export function step(
  dt: number,
  time: number,
  x: number,
  z: number,
  passenger: boolean,
  target: number | null,
  bikes: readonly RoadBody[] = [],
) {
  const red = redAt(time);
  const player = passenger ? { x: Infinity, z: Infinity } : { x, z };
  syncRouteContext(time);
  waitForVehicle.fill(-1);
  vehicleWaitCandidate.fill(0);
  walk(dt, time, player, fleet);

  // Follower clients in multiplayer smoothly interpolate to server-authoritative
  // vehicle snapshots so all players see the bus and traffic in sync.
  if (
    vehicleSyncRuntime.connected &&
    !vehicleSyncRuntime.authority &&
    !passenger &&
    target === null &&
    vehicleSyncRuntime.targets.size > 0
  ) {
    for (let i = 0; i < fleet.length; i++) {
      const sample = vehicleSyncRuntime.targets.get(i);
      if (!sample) continue;
      const vehicle = fleet[i];
      let blocked = false;
      const dx = sample.x - vehicle.x;
      const dz = sample.z - vehicle.z;
      const alpha = Math.min(
        1,
        dt * 10,
        (dt * 12) / Math.max(0.01, Math.hypot(dx, dz)),
      );
      {
        const angleDiff = Math.atan2(
          Math.sin(sample.yaw - vehicle.yaw),
          Math.cos(sample.yaw - vehicle.yaw),
        );
        // Check the swept interpolation too: a local scooter is not part of the fleet snapshot.
        const steps = Math.max(
          1,
          Math.ceil(
            (alpha *
              (Math.hypot(dx, dz) +
                Math.abs(angleDiff) * vehicleHalfLength(vehicle.kind))) /
              0.15,
          ),
        );
        syncProbe.kind = vehicle.kind;
        for (let sub = 0; sub < steps; sub++) {
          syncProbe.x = vehicle.x + (dx * alpha) / steps;
          syncProbe.z = vehicle.z + (dz * alpha) / steps;
          syncProbe.yaw = vehicle.yaw + (angleDiff * alpha) / steps;
          if (
            bikeBlocked(syncProbe, bikes) ||
            vehicleObbBlockerIndex(syncProbe, vehicle) >= 0
          ) {
            blocked = true;
            break;
          }
          if (vehicle !== taxi) {
            const forward =
              dx * Math.cos(vehicle.yaw) - dz * Math.sin(vehicle.yaw);
            const rolled = (Math.abs(forward) * alpha) / steps;
            vehicle.travel += rolled;
            if (forward < 0) vehicle.reverseTravel += rolled;
          }
          vehicle.x = syncProbe.x;
          vehicle.z = syncProbe.z;
          vehicle.yaw = syncProbe.yaw;
        }
      }
      if (blocked) {
        vehicle.speed = 0;
        vehicle.brake = true;
        continue;
      }
      vehicle.speed = sample.speed;
      vehicle.brake = sample.brake;
      vehicle.turn = sample.turn;
      if ("station" in vehicle) {
        vehicle.station = sample.station;
      }
      if (vehicle.kind === "bus") {
        busStopRuntime.doorOpenProgress +=
          (sample.doorOpen - busStopRuntime.doorOpenProgress) * alpha;
      }
    }
    syncBusPassengerPositions();
    return red;
  }

  updateBusTransit(dt, x, z);

  for (let driverIndex = 0; driverIndex < drivers.length; driverIndex++) {
    const driver = drivers[driverIndex];
    const fleetIndex = driverIndex + 1;
    driver.rerouteCooldown = Math.max(0, driver.rerouteCooldown - dt);
    const hasDeadlockPriority = time < deadlockPriorityUntil[fleetIndex];
    const recoveryActive = time < stuckRecoveryUntil[fleetIndex];
    const recoveryBlocker = recoveryActive
      ? stuckRecoveryBlocker[fleetIndex]
      : -1;
    const signalGap = signalDistance(driver, time);
    const junctionStop = hasDeadlockPriority
      ? Infinity
      : junctionGap(driver, dt, fleet, routeContext);
    let gap = Math.min(signalGap, junctionStop);
    let blockerIndex = Number.isFinite(junctionStop) ? driver.waitForIndex : -1;
    const playerGap = vehicleYieldGap(driver, player, 1.5, 2.9);
    const playerBlocked = playerGap < 0.25;
    gap = Math.min(gap, playerGap);

    const encountering = updateDriverEncounter(
      driverIndex + 1,
      driver,
      dt,
      x,
      z,
      !passenger,
    );
    if (isDriverOutside(driverIndex + 1)) {
      driver.speed = 0;
      driver.brake = true;
      driver.blockedFor = 0;
      driver.junctionWaitSince = Infinity;
      routeVehicles[driverIndex + 1].speed = 0;
      routeVehicles[driverIndex + 1].outside = true;
      waitForVehicle[driverIndex + 1] = -1;
      continue;
    }
    if (encountering) gap = 0;

    let pedestrianBlocked = false;
    for (const pedestrian of people) {
      if (!pedestrian.riding) {
        // When a crossing pedestrian has already stopped to yield beside the car,
        // use the tight vehicle-body envelope so car and pedestrian never deadlock.
        const pedHalfWidth =
          pedestrian.crossing && pedestrian.moving ? 1.55 : 1.2;
        const pedestrianGap = vehicleYieldGap(
          driver,
          pedestrian,
          pedHalfWidth,
          2.9,
        );
        if (pedestrianGap < 0.25) pedestrianBlocked = true;
        gap = Math.min(gap, pedestrianGap);
      }
    }

    const driverHalf = vehicleHalfLength(driver.kind);
    let facingStoppedVehicle = false;
    for (let otherIndex = 0; otherIndex < fleet.length; otherIndex++) {
      const other = fleet[otherIndex];
      if (other === driver) continue;
      // Priority and rerouting can clear blockerIndex without releasing
      // the physical obstruction. Observe it before applying either override.
      const spacing = driverHalf + vehicleHalfLength(other.kind) + 0.9;
      if (
        driver.speed < 0.2 &&
        other.speed < 0.2 &&
        Math.cos(driver.yaw - other.yaw) < -0.95 &&
        fleetVehicleYieldGap(driver, other, spacing) < 0.25
      )
        facingStoppedVehicle = true;
      if (recoveryActive && otherIndex === recoveryBlocker) continue;
      // When granted deadlock right-of-way to clear a mutual intersection lock,
      // skip the conservative yield cone against non-aligned blockers while
      // still strictly enforcing exact OBB SAT collision in advance().
      if (
        hasDeadlockPriority &&
        Math.cos(driver.yaw - other.yaw) < 0.75 &&
        !isDriverOutside(otherIndex)
      ) {
        continue;
      }
      const otherGap = fleetVehicleYieldGap(driver, other, spacing);
      if (otherGap < gap) {
        gap = otherGap;
        blockerIndex = otherIndex;
      }
    }
    for (const bike of bikes) {
      const spacing = driverHalf + vehicleHalfLength(bike.kind) + 0.9;
      const bikeGap = fleetVehicleYieldGap(driver, bike, spacing);
      if (bikeGap < gap) {
        gap = bikeGap;
      }
    }
    // Only stopped vehicles participate in wait cycles. Recording a moving
    // vehicle's prospective blocker creates a false cycle and grants both
    // opposing turns the right of way at once.
    waitForVehicle[driverIndex + 1] =
      gap < 0.25 && driver.speed < 0.2 ? blockerIndex : -1;

    const signalBlocked = Number.isFinite(signalGap) && signalGap < 0.35;
    const blocked = driver.speed < 0.2 && gap < 0.25;
    if (
      blocked &&
      !signalBlocked &&
      !encountering &&
      !playerBlocked &&
      !pedestrianBlocked &&
      driver.dwell <= 0 &&
      (blockerIndex >= 0 || driver.blockedFor >= DEADLOCK_WAIT_SECONDS) &&
      (isNearIntersection(driver) ||
        driver.blockedFor >= DEADLOCK_WAIT_SECONDS * 1.5)
    ) {
      vehicleWaitCandidate[fleetIndex] = 1;
    }
    if (blocked && !signalBlocked && !encountering) {
      if (!Number.isFinite(driver.junctionWaitSince))
        driver.junctionWaitSince = time;
      driver.blockedFor += dt;
      if (
        driver.blockedFor >= REROUTE_BLOCKED_SECONDS &&
        driver.rerouteCooldown <= 0
      ) {
        const forceDetour = driver.blockedFor >= REROUTE_BLOCKED_SECONDS * 1.5;
        if (
          !rerouteBlockedVehicle(driver, routeContext, {
            forceDetour,
            traffic: fleet,
          })
        )
          driver.rerouteCooldown = REROUTE_COOLDOWN_SECONDS;
      }
    } else if (driver.speed > 0.25 || signalBlocked || encountering) {
      driver.blockedFor = 0;
      driver.junctionWaitSince = Infinity;
    }

    if (driver.speed < 0.2 && !facingStoppedVehicle) {
      for (const bike of bikes) {
        if (
          Math.cos(driver.yaw - bike.yaw) < -0.95 &&
          fleetVehicleYieldGap(
            driver,
            bike,
            driverHalf + vehicleHalfLength(bike.kind) + 0.9,
          ) < 0.25
        ) {
          facingStoppedVehicle = true;
          break;
        }
      }
    }
    opposingWait[fleetIndex] =
      facingStoppedVehicle && !encountering && !driver.station
        ? opposingWait[fleetIndex] + dt
        : 0;
    const returning =
      !encountering &&
      !driver.station &&
      driver.dwell <= 0 &&
      returnToLane(driver, fleetIndex, dt, player, bikes);
    const collisionBlocker = returning
      ? -1
      : advance(
          driver,
          dt,
          gap,
          bikes,
          routeContext,
          fleet,
          recoveryActive ? OBB_RECOVERY_SPEED_LIMIT : undefined,
        );
    if (collisionBlocker >= 0 && waitForVehicle[driverIndex + 1] < 0) {
      waitForVehicle[driverIndex + 1] = collisionBlocker;
    }
    if (collisionBlocker !== -1 && !signalBlocked && !encountering) {
      if (!Number.isFinite(driver.junctionWaitSince))
        driver.junctionWaitSince = time;
      driver.blockedFor += dt;
    }

    const obbRecoveryEligible =
      !signalBlocked &&
      !encountering &&
      !playerBlocked &&
      !pedestrianBlocked &&
      !isDriverOutside(fleetIndex) &&
      (isNearIntersection(driver) ||
        driver.blockedFor >= DEADLOCK_WAIT_SECONDS * 1.5);
    recordVehicleObbStall(
      fleetIndex,
      collisionBlocker,
      dt,
      time,
      obbRecoveryEligible,
    );
    if (
      collisionBlocker >= 0 &&
      obbRecoveryEligible &&
      driver.speed < 0.2 &&
      driver.blockedFor >= DEADLOCK_WAIT_SECONDS
    ) {
      vehicleWaitCandidate[fleetIndex] = 1;
    }

    const state = routeVehicles[driverIndex + 1];
    state.x = driver.x;
    state.z = driver.z;
    state.yaw = driver.yaw;
    state.speed = driver.speed;
    state.blockedFor = driver.blockedFor;
    state.outside = isDriverOutside(driverIndex + 1);
  }

  taxi.rerouteCooldown = Math.max(0, taxi.rerouteCooldown - dt);
  const serviceActive = passenger || cab.phase !== "CRUISING";
  const encountering = updateDriverEncounter(0, taxi, dt, x, z, !serviceActive);
  if (isDriverOutside(0)) {
    taxi.speed = 0;
    taxi.brake = true;
    taxi.blockedFor = 0;
    taxi.junctionWaitSince = Infinity;
    routeVehicles[0].speed = 0;
    routeVehicles[0].outside = true;
  } else {
    const taxiRecoveryActive = time < stuckRecoveryUntil[0];
    const taxiRecoveryBlocker = taxiRecoveryActive
      ? stuckRecoveryBlocker[0]
      : -1;
    if (target === null && !route && !taxi.plan.length) cruise();
    if (route || (target === null && taxi.plan.length)) {
      if (encountering) {
        taxi.speed = Math.max(0, taxi.speed - dt * 5);
        taxi.brake = true;
      } else {
        driveCity(time, dt, x, z, passenger, target, bikes);
      }
    } else {
      const left =
        target !== null ? Math.max(0, target - taxi.travel) : Infinity;
      const approachingTurn = taxi.node % half > straight - 2.5;
      const hasTaxiDeadlockPriority = time < deadlockPriorityUntil[0];
      let gap = Math.min(left, clearance(taxi.yaw, time, taxiRecoveryBlocker));
      if (
        !hasTaxiDeadlockPriority &&
        !taxiRecoveryActive &&
        approachingTurn &&
        taxi.node % half <= straight + 0.5
      ) {
        // Yield before entering a Maple Street U-turn arc if an oncoming driver
        // is already crossing the turn zone in the destination lane.
        const turnCenterX = taxi.node < half ? end : -end;
        const turnSign = taxi.node < half ? 1 : -1;
        const destLaneSign = -turnSign;
        for (let i = 0; i < drivers.length; i++) {
          const other = drivers[i];
          const relX = (other.x - turnCenterX) * turnSign;
          if (
            relX > -5 &&
            relX < 10.5 &&
            other.z * destLaneSign > 0 &&
            Math.abs(other.z) < grid.radius
          ) {
            gap = Math.min(gap, Math.max(0, straight - (taxi.node % half)));
            waitForVehicle[0] = i + 1;
            break;
          }
        }
      }
      if (encountering) gap = 0;

      let signalBlocked = false;
      if (red) {
        for (const signal of signals) {
          const signalGap = ahead(taxi.node, signal);
          if (signalGap >= stopLine - grid.crossing - 1e-5) {
            const remaining = Math.max(
              0,
              signalGap - (stopLine - grid.crossing),
            );
            gap = Math.min(gap, remaining);
            if (remaining < 0.35) signalBlocked = true;
          }
        }
      }

      let playerBlocked = false;
      if (!passenger) {
        const dx = x - taxi.x;
        const dz = z - taxi.z;
        const c = Math.cos(taxi.yaw);
        const s = Math.sin(taxi.yaw);
        const forward = dx * c - dz * s;
        const crossing =
          Math.abs(z) < grid.radius &&
          [-end, end].some((value) => Math.abs(value - x) < 1.3);
        if (forward > 0 && Math.abs(dx * s + dz * c) < (crossing ? 2.3 : 1.5)) {
          playerBlocked = forward - 2.65 < 0.25;
          gap = Math.min(gap, Math.max(0, forward - 2.65));
        }
      }

      if (
        !signalBlocked &&
        !encountering &&
        left > 0.25 &&
        taxi.speed < 0.2 &&
        gap < 0.25
      ) {
        if (!Number.isFinite(taxi.junctionWaitSince))
          taxi.junctionWaitSince = time;
        taxi.blockedFor += dt;
        if (
          !playerBlocked &&
          waitForVehicle[0] >= 0 &&
          isNearIntersection(taxi)
        )
          vehicleWaitCandidate[0] = 1;
      } else if (taxi.speed > 0.25 || signalBlocked || encountering) {
        taxi.blockedFor = 0;
        taxi.junctionWaitSince = Infinity;
      }

      const speed = Math.min(
        taxiRecoveryActive ? OBB_RECOVERY_SPEED_LIMIT : Infinity,
        taxi.node % half > straight - 2 ? 2.7 : 5.4,
        Math.sqrt(5 * gap),
      );
      taxi.brake = speed < taxi.speed || gap < 0.3;
      taxi.speed += Math.max(-dt * 4, Math.min(dt * 2.8, speed - taxi.speed));
      const move = Math.min(gap, taxi.speed * dt);
      const next = (taxi.node + move) % length;
      const offset = Math.min(
        grid.berth - radius,
        Math.max(0, taxi.offset - dt * 0.65, (6 - left) * 0.16),
      );
      const nextPose = pose(next, offset);
      taxi.turn = steeringAngle(
        Math.atan2(
          Math.sin(nextPose.yaw - taxi.yaw),
          Math.cos(nextPose.yaw - taxi.yaw),
        ),
      );

      _taxiProbe.kind = taxi.kind;
      _taxiProbe.x = nextPose.x;
      _taxiProbe.z = nextPose.z;
      _taxiProbe.yaw = nextPose.yaw;
      const vehicleBlocker = vehicleObbBlockerIndex(_taxiProbe, taxi);
      const nextTaxiPose = { ...taxi, ...nextPose };
      const playerCollision = !passenger && overlaps(nextTaxiPose, x, z, 0.26);
      const pedestrianCollision = people.some(
        (person) =>
          !person.riding && overlaps(nextTaxiPose, person.x, person.z),
      );
      if (
        bikeBlocked(_taxiProbe, bikes) ||
        vehicleBlocker >= 0 ||
        playerCollision ||
        pedestrianCollision
      ) {
        taxi.speed = 0;
        taxi.brake = true;
        if (!signalBlocked && !playerBlocked && !pedestrianCollision)
          taxi.blockedFor += dt;
        const recoveryEligible =
          vehicleBlocker >= 0 &&
          !signalBlocked &&
          !playerBlocked &&
          !playerCollision &&
          !pedestrianCollision &&
          !isDriverOutside(vehicleBlocker) &&
          isNearIntersection(taxi);
        if (recoveryEligible) vehicleWaitCandidate[0] = 1;
        recordVehicleObbStall(0, vehicleBlocker, dt, time, recoveryEligible);
        rerouteTaxi(time, taxi.plan);
      } else {
        recordVehicleObbStall(0, -1, dt, time, false);
        taxi.node = next;
        taxi.travel += move;
        taxi.offset = offset;
        Object.assign(taxi, nextPose);
        if (gap <= move) taxi.speed = 0;
        if (move > 0.05) taxi.blockedFor = 0;
      }
    }
  }

  const taxiState = routeVehicles[0];
  taxiState.x = taxi.x;
  taxiState.z = taxi.z;
  taxiState.yaw = taxi.yaw;
  taxiState.speed = taxi.speed;
  taxiState.blockedFor = taxi.blockedFor;
  taxiState.outside = isDriverOutside(0);

  for (let start = 0; start < fleet.length; start++) {
    waitCyclePosition.fill(-1);
    let pathLength = 0;
    let current = start;
    while (
      current >= 0 &&
      current < fleet.length &&
      pathLength < fleet.length
    ) {
      const cycleStart = waitCyclePosition[current];
      if (cycleStart >= 0) {
        if (pathLength - cycleStart < 2) break;
        let priority = waitCyclePath[cycleStart];
        for (let index = cycleStart + 1; index < pathLength; index++) {
          const candidate = waitCyclePath[index];
          const priorityWait =
            priority === 0
              ? taxi.junctionWaitSince
              : drivers[priority - 1].junctionWaitSince;
          const candidateWait =
            candidate === 0
              ? taxi.junctionWaitSince
              : drivers[candidate - 1].junctionWaitSince;
          if (
            candidateWait < priorityWait ||
            (candidateWait === priorityWait && candidate < priority)
          )
            priority = candidate;
        }

        const requestReroute = (vehicleIndex: number) => {
          if (vehicleIndex === 0) {
            taxi.blockedFor = Math.max(
              taxi.blockedFor,
              REROUTE_BLOCKED_SECONDS,
            );
            taxi.rerouteCooldown = 0;
            if (routeDestination)
              rerouteTaxi(routeContext.time, route ?? taxi.plan, true);
            else if (taxi.goal)
              rerouteBlockedVehicle(
                taxi as typeof taxi & { goal: Lane },
                routeContext,
                { forceDetour: true, traffic: fleet },
              );
            return;
          }
          if (isDriverOutside(vehicleIndex)) return;
          const driver = drivers[vehicleIndex - 1];
          driver.blockedFor = Math.max(
            driver.blockedFor,
            REROUTE_BLOCKED_SECONDS,
          );
          driver.rerouteCooldown = 0;
          rerouteBlockedVehicle(driver, routeContext, {
            forceDetour: true,
            traffic: fleet,
          });
        };

        deadlockPriorityUntil[priority] = time + DEADLOCK_PRIORITY_SECONDS;
        requestReroute(priority);
        for (let index = cycleStart; index < pathLength; index++) {
          const vehicleIndex = waitCyclePath[index];
          if (vehicleIndex !== priority) requestReroute(vehicleIndex);
        }
        break;
      }
      waitCyclePosition[current] = pathLength;
      waitCyclePath[pathLength] = current;
      pathLength += 1;
      current = waitForVehicle[current];
    }
  }

  let stalledPriority = -1;
  let longestVehicleWait = DEADLOCK_WAIT_SECONDS;
  for (let vehicleIndex = 0; vehicleIndex < fleet.length; vehicleIndex++) {
    if (
      vehicleWaitCandidate[vehicleIndex] === 0 ||
      time < deadlockPriorityUntil[vehicleIndex] ||
      (vehicleIndex > 0 && isDriverOutside(vehicleIndex))
    )
      continue;

    const vehicle = fleet[vehicleIndex];
    const wait = "blockedFor" in vehicle ? vehicle.blockedFor : 0;
    if (wait > longestVehicleWait) {
      longestVehicleWait = wait;
      stalledPriority = vehicleIndex;
    }
  }
  if (stalledPriority >= 0) {
    deadlockPriorityUntil[stalledPriority] = time + DEADLOCK_PRIORITY_SECONDS;
  }

  syncBusPassengerPositions();
  if (
    vehicleSyncRuntime.connected &&
    vehicleSyncRuntime.authority &&
    time - lastVehiclePublishTime >= VEHICLE_SYNC_PUBLISH_INTERVAL_SECONDS
  ) {
    lastVehiclePublishTime = time;
    for (let i = 0; i < fleet.length; i++) {
      const v = fleet[i];
      const out = vehiclePublishBuffer[i];
      out.x = v.x;
      out.z = v.z;
      out.yaw = v.yaw;
      out.speed = v.speed;
      out.brake = v.brake;
      out.turn = v.turn;
      out.station = "station" in v ? Boolean(v.station) : false;
      out.doorOpen = v.kind === "bus" ? busStopRuntime.doorOpenProgress : 0;
    }
    publishVehicleStates(vehiclePublishBuffer);
  }
  return red;
}

export interface FleetCatalogEntry {
  vehicleCode: string;

  kind: string;

  playerTaxi: boolean;

  scheduledPassengerCount: number;
}

/**
 * Hydrates the active 3D fleet vehicle types from the backend `world_vehicles`
 * database table while preserving live simulation positions and route plans.
 */
export function hydrateFleetFromCatalog(
  entries: readonly FleetCatalogEntry[],
): void {
  const bus = entries.find((entry) => entry.kind === "bus");
  configureBusPassengerCount(bus?.scheduledPassengerCount ?? 0);
  if (!entries.length) return;
  const nonPlayer = entries.filter((entry) => !entry.playerTaxi);
  for (let i = 0; i < drivers.length && i < nonPlayer.length; i++) {
    const kind = nonPlayer[i].kind;
    if (kind) {
      drivers[i].kind = kind;
      routeVehicles[i + 1].kind = kind;
    }
  }
}

export { people };
