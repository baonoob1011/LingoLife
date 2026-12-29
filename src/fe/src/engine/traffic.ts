import { isDriverOutside, updateDriverEncounter } from "./driverEncounter";
import { cab } from "./ride";
import { bikeBlocked, type RoadBody } from "./bikeCollision";
import { redAt, stopLine } from "./signals";
import { isVf3PassengerCar } from "./vf3Brand";
import {
  drivers,
  advance,
  junctionGap,
  signalDistance,
  lanes,
  patrolStreets,
} from "./lanes";
import { people, walk } from "./people";
import { markers } from "./world";
import { grid, distance, meters, road, sites, type Point } from "./city";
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
  offset: 0,
  brake: false,
  kind: "taxi",
  ...pose(taxiStart),
  loop: 0,
  turn: 0,
  dwell: 0,
  plan: [] as Point[],
};
export const fleet = [taxi, ...drivers];
let route: Point[] | null = null;
let trip = 0;
function cruise() {
  const east = Math.cos(taxi.yaw) > 0;
  const goal = lanes.find(
    ({ a, b }) =>
      a.z === b.z &&
      Math.abs(a.z - taxi.z) < grid.radius &&
      b.x > a.x === east &&
      (taxi.x - a.x) * (taxi.x - b.x) < 0,
  );
  if (!goal) return;
  patrolStreets(goal, trip++, taxi.plan);
}

// The curb router starts on a horizontal street. Finish a turn or a
// north/south connector before switching from patrol to a passenger route.
function pickupRoute(destination: ReturnType<typeof stop>) {
  const prefix: Point[] = [taxi];
  for (const next of taxi.plan) {
    const from = prefix.at(-1)!;
    if (Math.abs(next.z - from.z) < 0.001 && Math.abs(next.x - from.x) > 1) {
      const yaw = next.x > from.x ? 0 : Math.PI;
      return [...prefix, ...road({ ...from, yaw }, destination).slice(1)];
    }
    prefix.push(next);
  }
  return road(taxi, destination);
}

export function dispatchCity(id: string) {
  const destination = stop(id);
  const points = pickupRoute(destination);
  route = taxi.plan = points.slice(1);
  return taxi.travel + meters(points);
}

export function releaseCity() {
  route = null;
  taxi.plan.length = 0;
}

function clearance(heading = taxi.yaw) {
  let free = Infinity;
  for (const other of drivers) {
    const dx = other.x - taxi.x,
      dz = other.z - taxi.z,
      c = Math.cos(heading),
      s = Math.sin(heading);
    const ahead = dx * c - dz * s;
    if (ahead > 0 && Math.abs(dx * s + dz * c) < 1.95)
      free = Math.min(free, Math.max(0, ahead - 4.7));
  }
  return free;
}

function driveCity(
  time: number,
  dt: number,
  x: number,
  z: number,
  passenger: boolean,
  target: number | null,
  bikes: readonly RoadBody[],
) {
  const points = route ?? taxi.plan;
  const point = points[0];
  if (!point) {
    taxi.brake = true;
    taxi.speed = 0;
    return;
  }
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
  const available = Math.min(
    playerGap,
    signalDistance({ x: taxi.x, z: taxi.z, yaw }, time),
    clearance(yaw),
    Math.max(0, left),
  );
  const desired = Math.min(gap < 4 ? 4 : 10, Math.sqrt(8 * available));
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
  if (bikeBlocked({ ...p, yaw: bodyYaw }, bikes)) {
    taxi.speed = 0;
    taxi.brake = true;
    return;
  }
  if (
    (!passenger && overlaps(p, x, z)) ||
    people.some((q) => !q.riding && overlaps(p, q.x, q.z))
  ) {
    taxi.speed = 0;
    return;
  }
  taxi.travel += d;
  taxi.x = p.x;
  taxi.z = p.z;
  taxi.yaw = bodyYaw;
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
  const halfLen = isVf3PassengerCar(car.kind) ? 1.62 : 2.1;
  const halfWid = isVf3PassengerCar(car.kind) ? 0.86 : 0.99;
  return (
    Math.abs(dx * c - dz * s) < halfLen + margin &&
    Math.abs(dx * s + dz * c) < halfWid + margin
  );
}
export const free = (x: number, z: number) =>
  !fleet.some((c) => overlaps(c, x, z)) &&
  !people.some((p) => !p.riding && Math.hypot(x - p.x, z - p.z) < 0.57);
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
  walk(dt, time, player, fleet);
  for (const [driverIndex, driver] of drivers.entries()) {
    let gap = Math.min(
      signalDistance(driver, time),
      junctionGap(driver, dt, taxi),
    );
    const c = Math.cos(driver.yaw),
      s = Math.sin(driver.yaw);
    function yieldTo(o: Point, width: number, space: number) {
      const dx = o.x - driver.x,
        dz = o.z - driver.z,
        f = dx * c - dz * s;
      if (f > 0 && Math.abs(dx * s + dz * c) < width)
        gap = Math.min(gap, Math.max(0, f - space));
    }
    yieldTo(player, 1.5, 2.9);
    if (updateDriverEncounter(driverIndex + 1, driver, dt, x, z, !passenger)) {
      if (isDriverOutside(driverIndex + 1)) {
        driver.speed = 0;
        driver.brake = true;
        continue;
      }
      gap = 0;
    }
    for (const p of people)
      if (!p.riding) yieldTo(p, p.crossing ? 2.25 : 1.5, 2.9);
    for (const other of fleet) if (other !== driver) yieldTo(other, 1.98, 5.1);
    advance(driver, dt, gap, bikes);
  }

  for (const car of [taxi]) {
    const serviceActive = passenger || cab.phase !== "CRUISING";
    const encountering = updateDriverEncounter(
      0,
      car,
      dt,
      x,
      z,
      !serviceActive,
    );
    if (isDriverOutside(0)) {
      car.speed = 0;
      car.brake = true;
      continue;
    }
    if (target === null && !route && !taxi.plan.length) cruise();
    if (route || (target === null && taxi.plan.length)) {
      if (encountering) {
        car.speed = Math.max(0, car.speed - dt * 5);
        car.brake = true;
        continue;
      }
      driveCity(time, dt, x, z, passenger, target, bikes);
      continue;
    }
    const left =
      car === taxi && target !== null
        ? Math.max(0, target - car.travel)
        : Infinity;
    let gap = Math.min(left, clearance());
    if (encountering) gap = 0;
    if (red)
      for (const signal of signals) {
        const distance = ahead(car.node, signal);
        if (distance >= stopLine - grid.crossing - 1e-5)
          gap = Math.min(
            gap,
            Math.max(0, distance - (stopLine - grid.crossing)),
          );
      }
    if (!passenger) {
      const dx = x - car.x,
        dz = z - car.z,
        c = Math.cos(car.yaw),
        s = Math.sin(car.yaw);
      const forward = dx * c - dz * s;
      const crossing =
        Math.abs(z) < grid.radius &&
        [-end, end].some((v) => Math.abs(v - x) < 1.3);
      if (forward > 0 && Math.abs(dx * s + dz * c) < (crossing ? 2.3 : 1.5))
        gap = Math.min(gap, Math.max(0, forward - 2.65));
    }
    const speed = Math.min(
      car.node % half > straight - 2 ? 2.7 : 5.4,
      Math.sqrt(5 * gap),
    );
    car.brake = speed < car.speed || gap < 0.3;
    car.speed += Math.max(-dt * 4, Math.min(dt * 2.8, speed - car.speed));
    const move = Math.min(gap, car.speed * dt);
    const next = (car.node + move) % length;
    const offset =
      car === taxi
        ? Math.min(
            grid.berth - radius,
            Math.max(0, car.offset - dt * 0.65, (6 - left) * 0.16),
          )
        : 0;
    const p = pose(next, offset);
    const turnAngle = Math.atan2(
      Math.sin(p.yaw - car.yaw),
      Math.cos(p.yaw - car.yaw),
    );
    car.turn = steeringAngle(turnAngle);

    if (
      bikeBlocked({ ...p, kind: car.kind }, bikes) ||
      (!passenger && overlaps({ ...car, ...p }, x, z, 0.26)) ||
      people.some((q) => !q.riding && overlaps({ ...car, ...p }, q.x, q.z))
    ) {
      car.speed = 0;
      continue;
    }
    car.node = next;
    car.travel += move;
    car.offset = offset;
    Object.assign(car, p);
    if (gap <= move) car.speed = 0;
  }
  return red;
}

export { people };
