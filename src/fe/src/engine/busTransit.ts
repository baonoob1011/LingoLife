import { BUS_BRAND } from "./busBrand";
import { sites } from "./city";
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
const stops = BUS_BRAND.passengers.stopIds.map((id) =>
  sites.find((site) => site.id === id)!,
);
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

function setLocal(
  person: Person,
  localX: number,
  localZ: number,
  height: number,
) {
  person.x = bus.x + localX * busCos + localZ * busSin;
  person.z = bus.z - localX * busSin + localZ * busCos;
  person.y = height;
  person.yaw = bus.yaw;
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
  person.moving = true;
  person.phase += 0.2;
}

function ease(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function nearestStop() {
  let closest = stops[0];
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
    setLocal(person, seat.x, seat.z, config.seatHeight);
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
    if (runtime.phase === "Departing" && bus.speed > 0.05) {
      runtime.phase = "Driving";
      runtime.stopId = "";
      runtime.elapsed = 0;
    }
    return;
  }

  if (runtime.phase === "Driving") {
    runtime.phase = "OpeningDoor";
    runtime.stopId = nearestStop().id;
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
    if (progress < 0.38) {
      const fraction = ease(progress / 0.38);
      setLocal(
        person,
        seat.x + (door.x - seat.x) * fraction,
        seat.z * (1 - fraction),
        config.seatHeight * (1 - fraction),
      );
    } else if (progress < 0.72) {
      const fraction = ease((progress - 0.38) / 0.34);
      setLocal(person, door.x, door.z * fraction, 0);
    } else {
      const fraction = ease((progress - 0.72) / 0.28);
      setLocal(person, door.x, door.z + (exteriorZ - door.z) * fraction, 0);
    }
    person.moving = true;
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
      if (progress < 0.3) {
        lerpWorld(
          person,
          person.busStartX,
          person.busStartZ,
          outsideX,
          outsideZ,
          ease(progress / 0.3),
          0,
        );
      } else if (progress < 0.62) {
        const fraction = ease((progress - 0.3) / 0.32);
        setLocal(
          person,
          door.x,
          door.z + 0.62 - (door.z + 0.62) * fraction,
          fraction * 0.2,
        );
      } else {
        const seat = config.seats[person.seatIndex];
        const fraction = ease((progress - 0.62) / 0.38);
        setLocal(
          person,
          door.x + (seat.x - door.x) * fraction,
          seat.z * fraction,
          0.2 + (config.seatHeight - 0.2) * fraction,
        );
      }
      person.moving = true;
      person.phase += dt * 5;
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
