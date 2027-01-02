import { BUS_BRAND, BUS_STOPS } from "./busBrand";
import { conversation, people, type Person } from "./people";
import { drivers } from "./lanes";
import { isDriverOutside } from "./driverEncounter";

export type BusStopPhase =
  | "Driving"
  | "OpeningDoor"
  | "Alighting"
  | "Boarding"
  | "ClosingDoor"
  | "Departing";

const bus = drivers.find((driver) => driver.kind === "bus")!;
const busDriverIndex = drivers.indexOf(bus) + 1;
const stops = BUS_STOPS;
const config = BUS_BRAND.passengers;

export const busStopRuntime = {
  phase: "Driving" as BusStopPhase,
  doorOpenProgress: 0,
  elapsed: 0,
  dwellElapsed: 0,
  stopId: "" as string,
  activePersonId: -1,
};

let activePerson: Person | null = null;
let busCos = 1;
let busSin = 0;

function localFacingYaw(dLocalX: number, dLocalZ: number): number {
  const worldDx = dLocalX * busCos + dLocalZ * busSin;
  const worldDz = -dLocalX * busSin + dLocalZ * busCos;
  return Math.atan2(worldDx, worldDz);
}

function setLocal(
  person: Person,
  localX: number,
  localZ: number,
  height: number,
  yaw = bus.yaw + Math.PI / 2,
) {
  person.x = bus.x + localX * busCos + localZ * busSin;
  person.z = bus.z - localX * busSin + localZ * busCos;
  person.y = height;
  person.yaw = yaw;
}

function lerpWorld(
  person: Person,
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  fraction: number,
  height: number,
) {
  person.x = startX + (endX - startX) * fraction;
  person.z = startZ + (endZ - startZ) * fraction;
  person.y = height;
  if (Math.hypot(endX - startX, endZ - startZ) > 0.05) {
    person.yaw = Math.atan2(endX - startX, endZ - startZ);
  }
  person.moving = true;
  person.phase += 0.2;
}

function ease(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function nearestStop() {
  let closest: (typeof stops)[number] = stops[0];
  let best = Infinity;
  for (const stop of stops) {
    const dx = bus.x - stop.curb[0];
    const dz = bus.z - stop.curb[1];
    const distanceSquared = dx * dx + dz * dz;
    if (distanceSquared < best) {
      best = distanceSquared;
      closest = stop;
    }
  }
  return closest;
}

function syncSeated() {
  busCos = Math.cos(bus.yaw);
  busSin = Math.sin(bus.yaw);
  for (const person of people) {
    if (!person.riding || person.busAction !== "Seated" || person.seatIndex < 0)
      continue;
    const seat = config.seats[person.seatIndex];
    setLocal(person, seat.x, seat.z, config.seatHeight, bus.yaw + Math.PI / 2);
    person.state = "Sitting";
    person.moving = false;
  }
}

export function syncBusPassengerPositions() {
  syncSeated();
}

export function updateBusTransit(dt: number, playerX: number, playerZ: number) {
  syncSeated();
  const runtime = busStopRuntime;
  if (!bus.station || bus.speed >= 0.05) {
    if (runtime.doorOpenProgress > 0) {
      runtime.doorOpenProgress = Math.max(
        0,
        runtime.doorOpenProgress - dt / config.doorSeconds,
      );
    }
    if (runtime.phase !== "Driving" && bus.speed > 0.05) {
      if (activePerson) {
        activePerson.moving = false;
        activePerson = null;
        runtime.activePersonId = -1;
      }
      runtime.phase = "Driving";
      runtime.stopId = "";
      runtime.elapsed = 0;
      runtime.dwellElapsed = 0;
    }
    return;
  }

  if (runtime.phase === "Driving") {
    const stop = nearestStop();
    if (
      Math.hypot(bus.x - stop.curb[0], bus.z - stop.curb[1]) >
      config.stopDetectionRadius
    )
      return;
    runtime.phase = "OpeningDoor";
    runtime.stopId = stop.id;
    runtime.elapsed = 0;
    runtime.dwellElapsed = 0;
  }

  if (runtime.phase !== "Departing") {
    bus.speed = 0;
    bus.brake = true;
    bus.dwell = Math.max(bus.dwell, dt * 2 + 0.05);
    runtime.dwellElapsed += dt;
  }
  runtime.elapsed += dt;

  if (runtime.phase === "OpeningDoor") {
    runtime.doorOpenProgress = ease(runtime.elapsed / config.doorSeconds);
    if (runtime.elapsed >= config.doorSeconds) {
      runtime.phase = "Alighting";
      runtime.elapsed = 0;
    }
    return;
  }

  if (runtime.phase === "Alighting") {
    if (!activePerson) {
      for (const person of people) {
        if (
          person.riding &&
          person.busAction === "Seated" &&
          person.schedule[person.stage]?.id === runtime.stopId
        ) {
          activePerson = person;
          break;
        }
      }
      if (!activePerson) {
        runtime.phase = "Boarding";
        runtime.elapsed = 0;
        return;
      }
      activePerson.busAction = "Alighting";
      activePerson.state = "Walking";
      activePerson.busMotion = 0;
      runtime.activePersonId = activePerson.id;
    }
    const person = activePerson;
    const seat = config.seats[person.seatIndex];
    const duration = config.transferSeconds;
    const door = config.door;
    const exteriorZ = door.z + 0.62;
    const landingX = bus.x + door.x * busCos + exteriorZ * busSin;
    const landingZ = bus.z - door.x * busSin + exteriorZ * busCos;
    let blockedLanding =
      Math.hypot(landingX - playerX, landingZ - playerZ) < 0.85;
    for (const other of people) {
      if (
        other !== person &&
        !other.riding &&
        Math.hypot(other.x - landingX, other.z - landingZ) < 0.7
      ) {
        blockedLanding = true;
        break;
      }
    }
    person.busMotion = Math.min(
      blockedLanding ? duration * 0.78 : duration,
      person.busMotion + dt,
    );
    const progress = person.busMotion / duration;
    if (progress < 0.22) {
      // Stand up from the bus seat and step into the center aisle.
      const fraction = ease(progress / 0.22);
      setLocal(
        person,
        seat.x,
        seat.z * (1 - fraction),
        config.floorHeight,
        localFacingYaw(0, -seat.z),
      );
      person.moving = fraction > 0.25;
    } else if (progress < 0.65) {
      // Walk along the bus aisle toward the rear exit door.
      const fraction = ease((progress - 0.22) / 0.43);
      setLocal(
        person,
        seat.x + (door.x - seat.x) * fraction,
        0,
        config.floorHeight,
        localFacingYaw(door.x - seat.x, 0),
      );
      person.moving = true;
    } else {
      // Step down out the open door onto the curb sidewalk.
      const fraction = ease((progress - 0.65) / 0.35);
      setLocal(
        person,
        door.x,
        exteriorZ * fraction,
        config.floorHeight * (1 - fraction),
        localFacingYaw(0, 1),
      );
      person.moving = true;
    }
    person.phase += dt * 5;
    if (person.busMotion >= duration) {
      person.riding = false;
      person.busAction = "None";
      person.seatIndex = -1;
      person.stage += 1;
      person.state = "Walking";
      person.route.length = 0;
      activePerson = null;
      runtime.activePersonId = -1;
    }
    return;
  }

  if (runtime.phase === "Boarding") {
    if (!activePerson) {
      let seatIndex = -1;
      for (let index = 0; index < config.seats.length; index++) {
        let occupied = false;
        for (const person of people) {
          if (person.seatIndex === index) {
            occupied = true;
            break;
          }
        }
        if (!occupied) {
          seatIndex = index;
          break;
        }
      }
      if (seatIndex >= 0) {
        for (const person of people) {
          if (
            person.busPassenger &&
            person !== conversation.person &&
            !person.riding &&
            person.busAction === "Waiting" &&
            person.schedule[person.stage]?.id === runtime.stopId &&
            Math.hypot(person.x - bus.x, person.z - bus.z) < 6
          ) {
            activePerson = person;
            break;
          }
        }
        if (activePerson) {
          activePerson.busAction = "Boarding";
          activePerson.state = "BoardingBus";
          activePerson.seatIndex = seatIndex;
          activePerson.busMotion = 0;
          activePerson.busStartX = activePerson.x;
          activePerson.busStartZ = activePerson.z;
          runtime.activePersonId = activePerson.id;
        }
      }
      if (!activePerson && runtime.dwellElapsed >= config.minDwellSeconds) {
        runtime.phase = "ClosingDoor";
        runtime.elapsed = 0;
        return;
      }
    }
    if (activePerson) {
      const person = activePerson;
      const duration = config.transferSeconds;
      person.busMotion = Math.min(duration, person.busMotion + dt);
      const progress = person.busMotion / duration;
      const door = config.door;
      const outsideX = bus.x + door.x * busCos + (door.z + 0.62) * busSin;
      const outsideZ = bus.z - door.x * busSin + (door.z + 0.62) * busCos;
      if (progress < 0.28) {
        lerpWorld(
          person,
          person.busStartX,
          person.busStartZ,
          outsideX,
          outsideZ,
          ease(progress / 0.28),
          0,
        );
      } else if (progress < 0.56) {
        const fraction = ease((progress - 0.28) / 0.28);
        setLocal(
          person,
          door.x,
          door.z + 0.62 - (door.z + 0.62) * fraction,
          fraction * config.floorHeight,
          localFacingYaw(0, -1),
        );
      } else if (progress < 0.86) {
        const seat = config.seats[person.seatIndex];
        const fraction = ease((progress - 0.56) / 0.3);
        setLocal(
          person,
          door.x + (seat.x - door.x) * fraction,
          seat.z * fraction,
          config.floorHeight,
          localFacingYaw(seat.x - door.x, seat.z),
        );
      } else {
        const seat = config.seats[person.seatIndex];
        setLocal(
          person,
          seat.x,
          seat.z,
          config.seatHeight,
          bus.yaw + Math.PI / 2,
        );
        person.state = "Sitting";
        person.moving = false;
      }
      if (progress < 0.86) {
        person.moving = true;
        person.phase += dt * 5;
      }
      if (person.busMotion >= duration) {
        person.riding = true;
        person.busAction = "Seated";
        person.state = "Sitting";
        person.stage += 1;
        person.moving = false;
        activePerson = null;
        runtime.activePersonId = -1;
      }
    }
    return;
  }

  if (runtime.phase === "ClosingDoor") {
    runtime.doorOpenProgress = 1 - ease(runtime.elapsed / config.doorSeconds);
    if (
      runtime.elapsed >= config.doorSeconds &&
      !isDriverOutside(busDriverIndex)
    ) {
      runtime.doorOpenProgress = 0;
      runtime.phase = "Departing";
      runtime.elapsed = 0;
      bus.dwell = 0;
      bus.station = false;
    }
  }
}
