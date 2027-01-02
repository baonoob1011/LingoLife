import { bikeBlocked, intersectsBike } from "./bikeCollision";
import { create } from "zustand";
import { grid, distance, road, meters, type Point } from "./city";
import {
  findNearestLaneForPose,
  vehicleHalfLength,
  lanes,
  lanePoint,
  patrolStreets,
  signalDistance,
} from "./lanes";
import { fleet, stops } from "./traffic";
import { people } from "./people";
import { GRAB_BIKE_BRAND, calculateGrabBikeFare } from "./grabBikeBrand";

export type GrabBikeRideState =
  | "AVAILABLE"
  | "PICKUP_REQUESTED"
  | "ARRIVING"
  | "WAITING_FOR_PASSENGER"
  | "PASSENGER_BOARDING"
  | "IN_TRANSIT"
  | "ARRIVED"
  | "COMPLETED"
  | "CANCELLED";

const ALLOWED_TRANSITIONS: Record<GrabBikeRideState, GrabBikeRideState[]> = {
  AVAILABLE: ["PICKUP_REQUESTED", "WAITING_FOR_PASSENGER"],
  PICKUP_REQUESTED: ["ARRIVING", "WAITING_FOR_PASSENGER", "CANCELLED"],
  ARRIVING: ["WAITING_FOR_PASSENGER", "CANCELLED"],
  WAITING_FOR_PASSENGER: ["PASSENGER_BOARDING", "CANCELLED"],
  PASSENGER_BOARDING: ["IN_TRANSIT", "CANCELLED"],
  IN_TRANSIT: ["ARRIVED", "CANCELLED"],
  ARRIVED: ["COMPLETED", "IN_TRANSIT"],
  COMPLETED: ["AVAILABLE"],
  CANCELLED: ["AVAILABLE"],
};

export interface GrabBikeUnit {
  vehicleId: string;

  driverId: string;

  driverName: string;

  plate: string;

  x: number;

  z: number;

  yaw: number;

  speed: number;

  travel: number;

  turn: number;

  lean: number;

  brake: boolean;

  rideState: GrabBikeRideState;

  passengerId: string | null;

  helmetOn: boolean;

  destinationId: string;

  destinationName: string;

  fareVnd: number;

  remainingMeters: number;

  plan: Point[];

  patrol: boolean;

  laneIdx: number;

  /** Seconds spent stalled while not waiting at a red light or parked. */
  stuckFor?: number;

  anim: number;
}

export interface GrabBikeSyncSnapshot {
  vehicleId: string;

  x: number;

  z: number;

  yaw: number;

  speed: number;

  driverId: string;

  passengerId: string | null;

  rideState: GrabBikeRideState;
}

const horizontalLanes = lanes.filter((l) => l.a.z === l.b.z);

function makeUnit(
  idx: number,
  x: number,
  z: number,
  yaw: number,
  patrol: boolean,
): GrabBikeUnit {
  const driver = GRAB_BIKE_BRAND.drivers[idx % GRAB_BIKE_BRAND.drivers.length];
  return {
    vehicleId: `grabbike-0${idx + 1}`,
    driverId: driver.id,
    driverName: driver.name,
    plate: driver.plate,
    x,
    z,
    yaw,
    speed: 0,
    travel: 0,
    turn: 0,
    lean: 0,
    brake: false,
    rideState: "AVAILABLE",
    passengerId: null,
    helmetOn: false,
    destinationId: "",
    destinationName: "",
    fareVnd: 0,
    remainingMeters: 0,
    plan: [],
    patrol,
    laneIdx: (idx * 3) % Math.max(1, horizontalLanes.length),
    anim: 0,
  };
}

// 1 GrabBike waiting at Maple Street curb (near Starbucks/GS25) + 2 cruising city streets!
export const grabBikes: GrabBikeUnit[] = [
  makeUnit(0, -1.2, -grid.pickup + 0.35, Math.PI, false),
];

function spawnPatrol(firstLane: number) {
  const { length, followGap } = GRAB_BIKE_BRAND.physics;
  for (let i = 0; i < horizontalLanes.length; i++) {
    const lane = horizontalLanes[(firstLane + i) % horizontalLanes.length];
    const yaw = lane.b.x > lane.a.x ? 0 : Math.PI;
    const end = distance(lane.a, lane.b) - grid.crossing - followGap;
    for (let d = grid.crossing + followGap; d < end; d += length) {
      const point = lanePoint(lane, d);
      const candidate = { ...point, yaw };
      if (bikeBlocked(candidate, fleet) || bikeBlocked(candidate, grabBikes))
        continue;
      grabBikes.push(makeUnit(grabBikes.length, point.x, point.z, yaw, true));
      return;
    }
  }
}
spawnPatrol(0);
spawnPatrol(2);

type GrabBikeStore = {
  activeBikeId: string | null;
  dialogOpen: boolean;
  nearbyBikeId: string | null;
  rideState: GrabBikeRideState;
  helmetOn: boolean;
  destinationId: string;
  fareVnd: number;
  remainingMeters: number;
  paid: boolean;
};

export const useGrabBike = create<GrabBikeStore>(() => ({
  activeBikeId: null,
  dialogOpen: false,
  nearbyBikeId: null,
  rideState: "AVAILABLE",
  helmetOn: false,
  destinationId: "",
  fareVnd: 0,
  remainingMeters: 0,
  paid: false,
}));

export function getActiveGrabBike(): GrabBikeUnit | null {
  const id = useGrabBike.getState().activeBikeId;
  return id ? (grabBikes.find((b) => b.vehicleId === id) ?? null) : null;
}

export function isRidingGrabBike(): boolean {
  const bike = getActiveGrabBike();
  if (!bike) return false;
  return (
    bike.rideState === "PASSENGER_BOARDING" ||
    bike.rideState === "IN_TRANSIT" ||
    bike.rideState === "ARRIVED"
  );
}

export function transitionGrabBike(
  bike: GrabBikeUnit,
  next: GrabBikeRideState,
): void {
  if (bike.rideState === next) return;
  if (!ALLOWED_TRANSITIONS[bike.rideState].includes(next)) {
    throw new Error(
      `Invalid GrabBike transition: ${bike.rideState} -> ${next}`,
    );
  }
  bike.rideState = next;
  bike.anim = 0;
  if (next === "AVAILABLE") {
    bike.passengerId = null;
    bike.helmetOn = false;
    bike.destinationId = "";
    bike.destinationName = "";
    bike.fareVnd = 0;
    bike.remainingMeters = 0;
    bike.plan = [];
  }
  if (useGrabBike.getState().activeBikeId === bike.vehicleId) {
    useGrabBike.setState({
      rideState: bike.rideState,
      helmetOn: bike.helmetOn,
      destinationId: bike.destinationId,
      fareVnd: bike.fareVnd,
      remainingMeters: bike.remainingMeters,
    });
  }
}

export function nearestAvailableGrabBike(
  px: number,
  pz: number,
): GrabBikeUnit | null {
  let best: GrabBikeUnit | null = null;
  let bestDist = 3.2;
  for (const b of grabBikes) {
    if (b.rideState !== "AVAILABLE" && b.rideState !== "WAITING_FOR_PASSENGER")
      continue;
    const d = Math.hypot(b.x - px, b.z - pz);
    if (d < bestDist) {
      bestDist = d;
      best = b;
    }
  }
  return best;
}

export function openGrabBikeDialog(bike: GrabBikeUnit, passengerId = "player") {
  const active = getActiveGrabBike();
  if (
    active &&
    active.vehicleId !== bike.vehicleId &&
    active.passengerId === passengerId
  ) {
    return false; // Prevent duplicate booking
  }
  if (bike.passengerId && bike.passengerId !== passengerId) {
    return false; // Prevent multiple players occupying the same passenger seat
  }
  bike.passengerId = passengerId;
  bike.speed = 0;
  if (bike.rideState === "AVAILABLE") {
    transitionGrabBike(bike, "WAITING_FOR_PASSENGER");
  }
  useGrabBike.setState({
    activeBikeId: bike.vehicleId,
    dialogOpen: true,
    rideState: bike.rideState,
    helmetOn: bike.helmetOn,
    destinationId: bike.destinationId,
    fareVnd: bike.fareVnd,
    remainingMeters: bike.remainingMeters,
    paid: false,
  });
  return true;
}

export function selectGrabBikeDestination(
  destinationId: string,
  destinationName: string,
): { fareVnd: number; distanceMeters: number } | null {
  const bike = getActiveGrabBike();
  if (!bike) return null;
  const targetStop = stops.find((s) => s.id === destinationId);
  if (!targetStop) return null;
  const points = road({ x: bike.x, z: bike.z, yaw: bike.yaw }, targetStop);
  const dist = Math.max(12, meters(points));
  const fareVnd = calculateGrabBikeFare(dist);
  bike.destinationId = destinationId;
  bike.destinationName = destinationName;
  bike.fareVnd = fareVnd;
  bike.remainingMeters = dist;
  bike.plan = points.slice(1);
  useGrabBike.setState({
    destinationId,
    fareVnd,
    remainingMeters: dist,
  });
  return { fareVnd, distanceMeters: dist };
}

export function putOnGrabBikeHelmet(): boolean {
  const bike = getActiveGrabBike();
  if (!bike) return false;
  bike.helmetOn = true;
  useGrabBike.setState({ helmetOn: true });
  return true;
}

export function startGrabBikeRide(): boolean {
  const bike = getActiveGrabBike();
  if (!bike || !bike.destinationId) return false;
  if (!bike.helmetOn) bike.helmetOn = true;
  if (bike.rideState === "WAITING_FOR_PASSENGER") {
    transitionGrabBike(bike, "PASSENGER_BOARDING");
  }
  if (bike.rideState === "PASSENGER_BOARDING") {
    transitionGrabBike(bike, "IN_TRANSIT");
  }
  useGrabBike.setState({
    helmetOn: true,
    rideState: bike.rideState,
  });
  return true;
}

export function stopGrabBikeNow(): boolean {
  const bike = getActiveGrabBike();
  if (!bike || bike.rideState !== "IN_TRANSIT") return false;
  bike.plan = [];
  bike.remainingMeters = 0;
  bike.speed = 0;
  transitionGrabBike(bike, "ARRIVED");
  return true;
}

export function payAndExitGrabBike(): boolean {
  const bike = getActiveGrabBike();
  if (!bike) return false;
  if (bike.rideState === "ARRIVED") {
    transitionGrabBike(bike, "COMPLETED");
  }
  if (bike.rideState === "COMPLETED") {
    transitionGrabBike(bike, "AVAILABLE");
  }
  useGrabBike.setState({
    activeBikeId: null,
    dialogOpen: false,
    rideState: "AVAILABLE",
    helmetOn: false,
    destinationId: "",
    fareVnd: 0,
    remainingMeters: 0,
    paid: true,
  });
  return true;
}

export function cancelGrabBikeRide(): void {
  const bike = getActiveGrabBike();
  if (bike) {
    if (bike.rideState !== "AVAILABLE") {
      if (ALLOWED_TRANSITIONS[bike.rideState].includes("CANCELLED")) {
        transitionGrabBike(bike, "CANCELLED");
      }
      if (ALLOWED_TRANSITIONS[bike.rideState].includes("AVAILABLE")) {
        transitionGrabBike(bike, "AVAILABLE");
      }
    }
  }
  useGrabBike.setState({
    activeBikeId: null,
    dialogOpen: false,
    rideState: "AVAILABLE",
    helmetOn: false,
    destinationId: "",
    fareVnd: 0,
    remainingMeters: 0,
    paid: false,
  });
}

function obstacleAhead(bike: GrabBikeUnit, px: number, pz: number): number {
  let minClear = Infinity;
  const cx = Math.cos(bike.yaw);
  const sz = -Math.sin(bike.yaw);
  // Check against all cars/buses/taxis in fleet
  for (const other of fleet) {
    const dx = other.x - bike.x;
    const dz = other.z - bike.z;
    const fwd = dx * cx + dz * sz;
    const lat = Math.abs(-dx * sz + dz * cx);
    if (fwd > 0 && lat < 1.35)
      minClear = Math.min(
        minClear,
        fwd - vehicleHalfLength(other.kind) - vehicleHalfLength(),
      );
  }
  // Check against other GrabBikes
  for (const other of grabBikes) {
    if (other === bike) continue;
    const dx = other.x - bike.x;
    const dz = other.z - bike.z;
    const fwd = dx * cx + dz * sz;
    const lat = Math.abs(-dx * sz + dz * cx);
    if (fwd > 0 && lat < 1.0) minClear = Math.min(minClear, fwd - 1.9);
  }
  // Check against walking NPCs & player (when not riding this bike)
  for (const p of people) {
    if (p.riding) continue;
    const dx = p.x - bike.x;
    const dz = p.z - bike.z;
    const fwd = dx * cx + dz * sz;
    const lat = Math.abs(-dx * sz + dz * cx);
    const lateralClearance = p.stationary ? 0.72 : 1.1;
    const stoppingDistance = p.stationary ? 0.9 : 1.4;
    if (fwd > 0 && fwd < 5 && lat < lateralClearance)
      minClear = Math.min(minClear, fwd - stoppingDistance);
  }
  if (
    bike.rideState !== "IN_TRANSIT" &&
    bike.rideState !== "PASSENGER_BOARDING"
  ) {
    const dx = px - bike.x;
    const dz = pz - bike.z;
    const fwd = dx * cx + dz * sz;
    const lat = Math.abs(-dx * sz + dz * cx);
    if (fwd > 0 && fwd < 5 && lat < 1.1)
      minClear = Math.min(minClear, fwd - 1.6);
  }
  return minClear;
}

const oncomingPaths = new WeakMap<
  GrabBikeUnit,
  { x: number; z: number; yaw: number; shift: number; progress: number }
>();
const reverseDistance = 5;
const reverseSpeed = 1.25;

function yieldToOncoming(
  bike: GrabBikeUnit,
  dt: number,
  px: number,
  pz: number,
) {
  let path = oncomingPaths.get(bike);
  if (!path) {
    if ((bike.stuckFor ?? 0) < 3.5 || bike.speed > 0.2) return false;
    const c = Math.cos(bike.yaw);
    const s = Math.sin(bike.yaw);
    const blocked = fleet.some((car) => {
      const dx = car.x - bike.x;
      const dz = car.z - bike.z;
      const forward = dx * c - dz * s;
      return (
        car.speed < 0.2 &&
        Math.cos(car.yaw - bike.yaw) < -0.9 &&
        forward > 0 &&
        forward < vehicleHalfLength(car.kind) + 3 &&
        Math.abs(dx * s + dz * c) < 1.7
      );
    });
    if (!blocked) return false;
    const lane = findNearestLaneForPose(bike.x, bike.z, bike.yaw);
    const yaw = Math.atan2(lane.a.z - lane.b.z, lane.b.x - lane.a.x);
    const dx = bike.x - lane.a.x;
    const dz = bike.z - lane.a.z;
    const side = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    if (
      Math.cos(yaw - bike.yaw) < 0.98 ||
      side >= 0 ||
      side < -grid.radius ||
      dx * Math.cos(yaw) - dz * Math.sin(yaw) < reverseDistance + 1
    ) {
      return false;
    }
    path = {
      x: bike.x,
      z: bike.z,
      yaw,
      shift: grid.radius / 2 - side,
      progress: 0,
    };
    oncomingPaths.set(bike, path);
  }
  const t = Math.min(1, path.progress + (dt * reverseSpeed) / reverseDistance);
  const offset = path.shift * t * t * (3 - 2 * t);
  const c = Math.cos(path.yaw);
  const s = Math.sin(path.yaw);
  reverseProbe.x = path.x - c * t * reverseDistance + s * offset;
  reverseProbe.z = path.z + s * t * reverseDistance + c * offset;
  reverseProbe.yaw =
    path.yaw + Math.atan((6 * path.shift * t * (1 - t)) / reverseDistance);
  bike.speed = 0;
  bike.brake = true;
  if (!isPoseSafeForBike(reverseProbe, bike, px, pz)) return true;
  bike.travel -= distance(bike, reverseProbe);
  Object.assign(bike, reverseProbe);
  path.progress = t;
  if (t === 1) {
    oncomingPaths.delete(bike);
    bike.stuckFor = 0;
    if (bike.patrol && bike.rideState === "AVAILABLE") {
      bike.plan.length = 0;
      patrolStreets(
        findNearestLaneForPose(bike.x, bike.z, bike.yaw),
        bike.laneIdx++,
        bike.plan,
      );
    }
  }
  return true;
}

const reversePaths = new WeakMap<
  GrabBikeUnit,
  {
    startX: number;
    startZ: number;
    endX: number;
    endZ: number;
    startYaw: number;
    endYaw: number;
    progress: number;
    duration: number;
  }
>();
const reverseProbe = { x: 0, z: 0, yaw: 0 };
const BIKE_STUCK_YIELD_SECONDS = 2.4;
const BIKE_STUCK_RELOCATE_SECONDS = 6.0;

function isPoseSafeForBike(
  candidate: { x: number; z: number; yaw: number },
  bike: GrabBikeUnit,
  px: number,
  pz: number,
): boolean {
  if (bikeBlocked(candidate, fleet) || bikeBlocked(candidate, grabBikes, bike))
    return false;
  if (
    bike.rideState !== "IN_TRANSIT" &&
    Math.hypot(px - candidate.x, pz - candidate.z) < 1.5
  )
    return false;
  if (people.some((p) => !p.riding && distance(p, candidate) < 1.4))
    return false;
  return true;
}

function yieldToDeadlock(
  bike: GrabBikeUnit,
  dt: number,
  px: number,
  pz: number,
) {
  let path = reversePaths.get(bike);
  if (!path) {
    const stuck = bike.stuckFor ?? 0;
    if (stuck < BIKE_STUCK_YIELD_SECONDS || bike.speed > 0.2) return false;
    const c = Math.cos(bike.yaw);
    const s = Math.sin(bike.yaw);
    const blockedByStoppedVehicle = fleet.some((car) => {
      if (car.speed >= 0.25) return false;
      const dx = car.x - bike.x;
      const dz = car.z - bike.z;
      const forward = dx * c - dz * s;
      const lateral = Math.abs(dx * s + dz * c);
      return (
        forward > -1.2 &&
        forward < vehicleHalfLength(car.kind) + 3.4 &&
        lateral < 2.6
      );
    });
    const blockedByStoppedBike = grabBikes.some((other) => {
      if (other === bike || other.speed >= 0.25) return false;
      return distance(bike, other) < 3.6;
    });
    if (!blockedByStoppedVehicle && !blockedByStoppedBike) return false;

    // Try nimble motorcycle escape maneuvers: pull right to curb, back up + pull right,
    // pull left, or back up straight out of the intersection box.
    const maneuvers: Array<[number, number]> = [
      [-1.8, 1.8],
      [-3.2, 1.5],
      [0.6, 2.0],
      [-3.6, 0.0],
      [-2.2, -1.8],
      [-4.8, 1.2],
      [-4.8, -1.2],
    ];
    for (const [backShift, rightShift] of maneuvers) {
      // Forward vector is (c, -s); right-hand vector is (s, c).
      const endX = bike.x + c * backShift + s * rightShift;
      const endZ = bike.z - s * backShift + c * rightShift;
      const endCandidate = { x: endX, z: endZ, yaw: bike.yaw };
      const midCandidate = {
        x: (bike.x + endX) * 0.5,
        z: (bike.z + endZ) * 0.5,
        yaw: bike.yaw,
      };
      if (
        isPoseSafeForBike(endCandidate, bike, px, pz) &&
        isPoseSafeForBike(midCandidate, bike, px, pz)
      ) {
        const travelLen = Math.hypot(endX - bike.x, endZ - bike.z);
        path = {
          startX: bike.x,
          startZ: bike.z,
          endX,
          endZ,
          startYaw: bike.yaw,
          endYaw: bike.yaw,
          progress: 0,
          duration: Math.max(0.7, travelLen / 2.2),
        };
        reversePaths.set(bike, path);
        break;
      }
    }

    // Last-resort self-healing: if a patrolling unoccupied bike is completely boxed in
    // for >6s, smoothly reassign it to the nearest clear street lane so intersections never lock.
    if (
      !path &&
      stuck >= BIKE_STUCK_RELOCATE_SECONDS &&
      bike.patrol &&
      bike.rideState === "AVAILABLE"
    ) {
      const lane = findNearestLaneForPose(bike.x, bike.z, bike.yaw);
      const laneYaw = Math.atan2(lane.a.z - lane.b.z, lane.b.x - lane.a.x);
      const reloc = {
        x: (lane.a.x + lane.b.x) * 0.5,
        z: (lane.a.z + lane.b.z) * 0.5,
        yaw: laneYaw,
      };
      if (isPoseSafeForBike(reloc, bike, px, pz)) {
        bike.x = reloc.x;
        bike.z = reloc.z;
        bike.yaw = reloc.yaw;
        bike.speed = 0;
        bike.stuckFor = 0;
        bike.plan.length = 0;
        patrolStreets(lane, bike.laneIdx++, bike.plan);
        return true;
      }
    }
    if (!path) return false;
  }

  const nextProgress = Math.min(1, path.progress + dt / path.duration);
  const eased = nextProgress * nextProgress * (3 - 2 * nextProgress);
  reverseProbe.x = path.startX + (path.endX - path.startX) * eased;
  reverseProbe.z = path.startZ + (path.endZ - path.startZ) * eased;
  reverseProbe.yaw = path.startYaw;
  bike.speed = 0;
  bike.brake = true;
  if (!isPoseSafeForBike(reverseProbe, bike, px, pz)) {
    reversePaths.delete(bike);
    return false;
  }
  bike.travel -= distance(bike, reverseProbe);
  Object.assign(bike, reverseProbe);
  path.progress = nextProgress;
  if (nextProgress >= 1) {
    reversePaths.delete(bike);
    bike.stuckFor = 0;
    if (bike.patrol && bike.rideState === "AVAILABLE") {
      bike.plan.length = 0;
      patrolStreets(
        findNearestLaneForPose(bike.x, bike.z, bike.yaw),
        bike.laneIdx++,
        bike.plan,
      );
    }
  }
  return true;
}

function separateOverlappingBike(bike: (typeof grabBikes)[number]): void {
  if (bike.rideState !== "AVAILABLE" || !bikeBlocked(bike, fleet)) return;
  const cos = Math.cos(bike.yaw);
  const sin = Math.sin(bike.yaw);
  for (const shift of [3.8, -3.8, 5.6, -5.6]) {
    const candidate = {
      x: bike.x + cos * shift,
      z: bike.z - sin * shift,
      yaw: bike.yaw,
    };
    if (
      !bikeBlocked(candidate, fleet) &&
      !bikeBlocked(candidate, grabBikes, bike)
    ) {
      bike.x = candidate.x;
      bike.z = candidate.z;
      bike.speed = 0;
      return;
    }
  }
}

export function stepGrabBikes(
  dt: number,
  time: number,
  px: number,
  pz: number,
) {
  const { maxSpeed, cruiseSpeed, accel, brake, followGap } =
    GRAB_BIKE_BRAND.physics;
  const activeId = useGrabBike.getState().activeBikeId;

  for (const bike of grabBikes) {
    separateOverlappingBike(bike);
    // Idle/waiting curb bike
    if (
      bike.rideState === "WAITING_FOR_PASSENGER" ||
      bike.rideState === "PASSENGER_BOARDING" ||
      bike.rideState === "ARRIVED" ||
      (bike.rideState === "AVAILABLE" && !bike.patrol)
    ) {
      bike.speed = Math.max(0, bike.speed - brake * dt);
      bike.brake = bike.speed > 0.1;
      bike.turn *= 0.85;
      bike.lean *= 0.85;
      continue;
    }

    // Assign patrol route for cruising GrabBikes
    if (
      bike.rideState === "AVAILABLE" &&
      bike.patrol &&
      bike.plan.length === 0
    ) {
      // Follow the same directed lanes and corner arcs as cruising taxis.
      const east = Math.cos(bike.yaw) > 0;
      const lane = horizontalLanes.find(
        ({ a, b }) =>
          b.x > a.x === east &&
          Math.abs(a.z - bike.z) < grid.radius &&
          (bike.x - a.x) * (bike.x - b.x) <= 0,
      );
      if (lane) patrolStreets(lane, bike.laneIdx++, bike.plan);
      else bike.patrol = false;
    }

    if (bike.plan.length === 0) {
      bike.speed = Math.max(0, bike.speed - brake * dt);
      bike.brake = true;
      if (bike.rideState === "IN_TRANSIT") {
        transitionGrabBike(bike, "ARRIVED");
      }
      continue;
    }

    if (yieldToOncoming(bike, dt, px, pz)) continue;
    if (yieldToDeadlock(bike, dt, px, pz)) continue;
    const goal = bike.plan[0];
    const dx = goal.x - bike.x;
    const dz = goal.z - bike.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.75) {
      bike.plan.shift();
      if (bike.plan.length === 0 && bike.rideState === "IN_TRANSIT") {
        bike.speed = 0;
        bike.remainingMeters = 0;
        transitionGrabBike(bike, "ARRIVED");
      }
      continue;
    }

    // Compute desired yaw & smooth motorcycle turning + lean-into-turn
    const desiredYaw = Math.atan2(-dz, dx);
    let deltaYaw = Math.atan2(
      Math.sin(desiredYaw - bike.yaw),
      Math.cos(desiredYaw - bike.yaw),
    );
    // Slow before tight turns so the turning radius fits the next waypoint.
    const turnRate = 2.6;
    const headingError = Math.abs(deltaYaw);
    const maxTurnRate = turnRate * dt;
    deltaYaw = Math.max(-maxTurnRate, Math.min(maxTurnRate, deltaYaw));
    const previousYaw = bike.yaw;
    bike.yaw += deltaYaw;
    bike.turn = Math.max(-0.48, Math.min(0.48, deltaYaw * 14));
    bike.lean =
      bike.lean * 0.85 +
      Math.max(-0.22, Math.min(0.22, -bike.turn * 0.45)) * 0.15;

    // Traffic light & obstacle clearance check
    let targetSpeed = bike.rideState === "IN_TRANSIT" ? maxSpeed : cruiseSpeed;
    if (headingError > Math.PI / 2) targetSpeed = 0;
    else if (headingError > maxTurnRate)
      targetSpeed = Math.min(
        targetSpeed,
        (dist * turnRate) / (2 * Math.sin(headingError)),
      );

    const clear = obstacleAhead(bike, px, pz);
    if (clear < followGap) {
      targetSpeed = clear < 1.2 ? 0 : Math.min(targetSpeed, clear * 1.1);
    }

    const signalGap = signalDistance(bike, time);
    targetSpeed = Math.min(targetSpeed, Math.sqrt(2 * brake * signalGap));

    if (bike.speed < targetSpeed) {
      bike.speed = Math.min(targetSpeed, bike.speed + accel * dt);
      bike.brake = false;
    } else {
      bike.speed = Math.max(targetSpeed, bike.speed - brake * dt);
      bike.brake = bike.speed > 0.2 && targetSpeed < bike.speed - 0.15;
    }

    const stepDist = Math.min(signalGap, bike.speed * dt);
    if (stepDist < bike.speed * dt) {
      bike.speed = 0;
      bike.brake = true;
    }
    const signalBlocked = Number.isFinite(signalGap) && signalGap < 0.35;
    const candidate = {
      x: bike.x + Math.cos(bike.yaw) * stepDist,
      z: bike.z - Math.sin(bike.yaw) * stepDist,
      yaw: bike.yaw,
    };
    const blockedByFleet = fleet.some((car) => {
      if (!intersectsBike(candidate, car)) return false;
      if (intersectsBike(bike, car)) {
        const currDistSq = (bike.x - car.x) ** 2 + (bike.z - car.z) ** 2;
        const nextDistSq =
          (candidate.x - car.x) ** 2 + (candidate.z - car.z) ** 2;
        if (nextDistSq > currDistSq + 1e-6) return false;
      }
      return true;
    });
    if (blockedByFleet || bikeBlocked(candidate, grabBikes, bike)) {
      bike.yaw = previousYaw;
      bike.speed = 0;
      bike.turn = 0;
      bike.lean = 0;
      bike.brake = true;
      if (!signalBlocked) bike.stuckFor = (bike.stuckFor ?? 0) + dt;
      continue;
    }
    if (bike.speed < 0.2 && !signalBlocked) {
      bike.stuckFor = (bike.stuckFor ?? 0) + dt;
    } else {
      bike.stuckFor = 0;
    }
    bike.x = candidate.x;
    bike.z = candidate.z;
    bike.travel += stepDist;

    if (bike.rideState === "IN_TRANSIT") {
      const rem =
        dist +
        bike.plan.slice(1).reduce((acc, p, i) => {
          const prev = i === 0 ? goal : bike.plan[i];
          return acc + distance(prev, p);
        }, 0);
      bike.remainingMeters = Math.max(0, rem);
      if (bike.vehicleId === activeId) {
        useGrabBike.setState({ remainingMeters: bike.remainingMeters });
      }
    }
  }

  // Update nearby available GrabBike prompt
  if (!activeId) {
    const near = nearestAvailableGrabBike(px, pz);
    const nextId = near?.vehicleId ?? null;
    if (useGrabBike.getState().nearbyBikeId !== nextId) {
      useGrabBike.setState({ nearbyBikeId: nextId });
    }
  }
}

/**
 * Multiplayer AOI-filtered synchronization snapshot:
 * Transmits ONLY lightweight dynamic state (never geometry, textures, or static models).
 */
export function getGrabBikeSyncSnapshots(
  viewerX: number,
  viewerZ: number,
  aoiRadius = GRAB_BIKE_BRAND.physics.aoiRadius,
): GrabBikeSyncSnapshot[] {
  const out: GrabBikeSyncSnapshot[] = [];
  for (const b of grabBikes) {
    if (Math.hypot(b.x - viewerX, b.z - viewerZ) <= aoiRadius) {
      out.push({
        vehicleId: b.vehicleId,
        x: Math.round(b.x * 100) / 100,
        z: Math.round(b.z * 100) / 100,
        yaw: Math.round(b.yaw * 1000) / 1000,
        speed: Math.round(b.speed * 100) / 100,
        driverId: b.driverId,
        passengerId: b.passengerId,
        rideState: b.rideState,
      });
    }
  }
  return out;
}
