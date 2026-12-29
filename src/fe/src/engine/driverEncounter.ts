export const driverLine =
  "Excuse me, could you please move? I need to get through.";

export const driverThankLine = "Thank you!";

export type DriverPhase =
  | "DRIVING"
  | "BRAKING"
  | "STOPPED"
  | "DRIVER_EXITING"
  | "TALKING"
  | "WAITING_CLEAR"
  | "THANKING"
  | "DRIVER_ENTERING";

export const EXIT_DURATION = 2.6;
export const TALK_DURATION = 4.2;
export const THANK_DURATION = 1.6;
export const ENTER_DURATION = 2.6;

const SEAT_SIDE_OFFSET = 0.41;
const RAW_MAX_SIDE_OFFSET = 2.32;
const TARGET_MAX_SIDE_OFFSET = 1.32;
export const GUARDRAIL_EDGE_CLEARANCE = 0.55;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Shared door open factor [0..1] synchronized between vehicle door mesh and FleetDriver.
 * Door opens for driver step-out, closes behind the driver before they walk forward,
 * then re-opens when they return to step back in.
 * Buses use a delayed right-side Door_RR cycle to match walking down the aisle first.
 */
export function computeDoorOpenFactor(
  phase: DriverPhase | undefined,
  elapsed: number,
  kind?: string,
): number {
  if (kind === "bus") {
    if (phase === "DRIVER_EXITING") {
      if (elapsed < 1.35) return smoothstep(0.25, 0.82, elapsed);
      return 1 - smoothstep(1.35, 1.72, elapsed);
    }
    if (phase === "DRIVER_ENTERING") {
      if (elapsed < 0.92) return 0;
      if (elapsed < 1.8) return smoothstep(0.92, 1.32, elapsed);
      return 1 - smoothstep(1.8, 2.32, elapsed);
    }
    return 0;
  }
  if (phase === "DRIVER_EXITING") {
    if (elapsed < 1.15) return smoothstep(0.05, 0.65, elapsed);
    return 1 - smoothstep(1.15, 1.58, elapsed);
  }
  if (phase === "DRIVER_ENTERING") {
    if (elapsed < 1.0) return 0;
    if (elapsed < 2.02) return smoothstep(1.0, 1.45, elapsed);
    return 1 - smoothstep(2.02, ENTER_DURATION - 0.08, elapsed);
  }
  return 0;
}

export interface DriverMotionPose {
  px: number;
  py: number;
  pz: number;
  yaw: number;
  worldX: number;
  worldZ: number;
  walking: boolean;
  crouchOut: boolean;
  visible: boolean;
}

/**
 * Computes a collision-free local & world pose for an exiting/entering driver:
 * 1) Steps out strictly behind the open door blade,
 * 2) Waits for the door to close before walking forward along the car side,
 * 3) Clamps world position inside perimeter road guardrails.
 */
export function resolveDriverMotionPose(
  car: { x: number; z: number; yaw: number; kind?: string },
  phase: DriverPhase,
  elapsed: number,
  worldBounds?: readonly number[],
): DriverMotionPose {
  const isTaxi = car.kind === "taxi";
  const seatX = isTaxi ? 0.36 : 0.14;
  const seatZ = -0.41;
  // Step-out X sits strictly behind the open Door_FL swept tip (VF3 tip ~0.20, XanhSM tip ~0.49)
  const stepOutX = isTaxi ? 0.08 : -0.24;
  const stepOutZ = -1.26;
  const standX = isTaxi ? 1.48 : 1.24;
  const standZ = -1.3;

  const t =
    phase === "DRIVER_EXITING"
      ? Math.max(0, Math.min(EXIT_DURATION, elapsed))
      : phase === "DRIVER_ENTERING"
        ? Math.max(0, Math.min(EXIT_DURATION, ENTER_DURATION - elapsed))
        : EXIT_DURATION;

  let rawPx: number;
  let py: number;
  let rawPz: number;
  let yaw: number;
  let walking = false;
  let crouchOut = false;

  if (t <= 0.55) {
    rawPx = seatX;
    py = -0.32;
    rawPz = seatZ;
    yaw = Math.PI;
    crouchOut = true;
  } else if (t <= 1.15) {
    const u = smoothstep(0.55, 1.15, t);
    rawPx = seatX + (stepOutX - seatX) * u;
    py = -0.32 * (1 - u);
    rawPz = seatZ + (stepOutZ - seatZ) * u;
    yaw = Math.PI - u * 0.5;
    crouchOut = u < 0.45;
    walking = u >= 0.3;
  } else if (t <= 1.58) {
    // Pause beside rear of door while closing door and turning toward front of vehicle
    const u = smoothstep(1.15, 1.58, t);
    rawPx = stepOutX;
    py = 0;
    rawPz = stepOutZ;
    yaw = Math.PI - 0.5 - u * (Math.PI / 2 - 0.5);
  } else {
    // Door is now fully closed: walk forward along the closed car side to stand beside hood
    const u = smoothstep(1.58, EXIT_DURATION, t);
    rawPx = stepOutX + (standX - stepOutX) * u;
    py = 0;
    rawPz = stepOutZ + (standZ - stepOutZ) * u;
    yaw = Math.PI / 2 - u * 0.65;
    walking = u > 0.02 && u < 0.98;
  }

  if (phase === "DRIVER_ENTERING" && walking) {
    yaw += Math.PI;
  }

  const clamped = clampDriverToBounds(car, rawPx, rawPz, worldBounds);
  return {
    px: clamped.px,
    py,
    pz: clamped.pz,
    yaw,
    worldX: clamped.worldX,
    worldZ: clamped.worldZ,
    walking,
    crouchOut,
    visible: t >= 0.48,
  };
}

export function clampDriverToBounds(
  car: { x: number; z: number; yaw: number },
  rawPx: number,
  rawPz: number,
  worldBounds?: readonly number[],
): { px: number; pz: number; worldX: number; worldZ: number } {
  let px = rawPx;
  let pz = rawPz;
  const cos = Math.cos(car.yaw);
  const sin = Math.sin(car.yaw);
  let worldX = car.x + px * cos + pz * sin;
  let worldZ = car.z - px * sin + pz * cos;

  if (worldBounds && worldBounds.length >= 4) {
    const minX = Math.min(worldBounds[0], -28.0);
    const maxZ = Math.max(worldBounds[3], 47.5);
    const clampedX = Math.min(
      worldBounds[2] - GUARDRAIL_EDGE_CLEARANCE,
      Math.max(minX + GUARDRAIL_EDGE_CLEARANCE, worldX),
    );
    const clampedZ = Math.min(
      maxZ - GUARDRAIL_EDGE_CLEARANCE,
      Math.max(worldBounds[1] + GUARDRAIL_EDGE_CLEARANCE, worldZ),
    );
    if (clampedX !== worldX || clampedZ !== worldZ) {
      worldX = clampedX;
      worldZ = clampedZ;
      const dx = worldX - car.x;
      const dz = worldZ - car.z;
      px = dx * cos - dz * sin;
      pz = dx * sin + dz * cos;
    }
  }

  return { px, pz, worldX, worldZ };
}

/**
 * Remaps a raw lateral step-out offset so the driver stays beside the vehicle
 * instead of walking across the road or through perimeter steel guardrails.
 */
export function resolveDriverLocalPosition(
  car: { x: number; z: number; yaw: number },
  rawPx: number,
  rawPz: number,
  worldBounds?: readonly number[],
): { px: number; pz: number; worldX: number; worldZ: number } {
  const rawSide = -rawPz;
  const scaledSide =
    rawSide <= SEAT_SIDE_OFFSET
      ? rawSide
      : SEAT_SIDE_OFFSET +
        ((rawSide - SEAT_SIDE_OFFSET) /
          (RAW_MAX_SIDE_OFFSET - SEAT_SIDE_OFFSET)) *
          (TARGET_MAX_SIDE_OFFSET - SEAT_SIDE_OFFSET);
  return clampDriverToBounds(car, rawPx, -scaledSide, worldBounds);
}

export type Encounter = {
  phase: DriverPhase;
  elapsed: number;
  cooldown: number;
  served: boolean;
  playerX: number;
  playerZ: number;
};
export const encounters: Encounter[] = [];

export function isDriverOutside(index: number): boolean {
  const phase = encounters[index]?.phase;
  return (
    phase === "DRIVER_EXITING" ||
    phase === "TALKING" ||
    phase === "WAITING_CLEAR" ||
    phase === "THANKING" ||
    phase === "DRIVER_ENTERING"
  );
}

export function updateDriverEncounter(
  index: number,
  car: { x: number; z: number; yaw: number; speed: number; kind: string },
  dt: number,
  playerX: number,
  playerZ: number,
  enabled = true,
): boolean {
  const encounter =
    encounters[index] ??
    (encounters[index] = {
      phase: "DRIVING",
      elapsed: 0,
      cooldown: 0,
      served: false,
      playerX,
      playerZ,
    });
  encounter.elapsed += dt;
  encounter.cooldown = Math.max(0, encounter.cooldown - dt);
  encounter.playerX = playerX;
  encounter.playerZ = playerZ;
  const dx = playerX - car.x;
  const dz = playerZ - car.z;
  const forward = dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw);
  const side = Math.abs(dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw));
  const maxForward =
    car.kind === "bus"
      ? encounter.phase === "DRIVING"
        ? 4.8
        : 5.2
      : encounter.phase === "DRIVING"
        ? 3.4
        : 3.8;
  const maxSide = car.kind === "bus" ? 1.75 : 1.3;
  const blocked =
    enabled && forward > 0 && forward < maxForward && side < maxSide;
  if (!blocked) encounter.served = false;
  const enter = (phase: DriverPhase) => {
    encounter.phase = phase;
    encounter.elapsed = 0;
  };
  switch (encounter.phase) {
    case "DRIVING":
      if (blocked && encounter.cooldown === 0) enter("BRAKING");
      break;
    case "BRAKING":
      if (!blocked) enter("DRIVING");
      else if (car.speed < 0.15) enter("STOPPED");
      break;
    case "STOPPED":
      if (!blocked) enter("DRIVING");
      else if (encounter.elapsed > 0.55 && !encounter.served)
        enter("DRIVER_EXITING");
      break;
    case "DRIVER_EXITING":
      if (encounter.elapsed >= EXIT_DURATION) enter("TALKING");
      break;
    case "TALKING":
      if (encounter.elapsed >= TALK_DURATION) {
        enter(blocked ? "WAITING_CLEAR" : "THANKING");
      }
      break;
    case "WAITING_CLEAR":
      if (!blocked) enter("THANKING");
      else if (encounter.elapsed >= 12) enter("DRIVER_ENTERING");
      break;
    case "THANKING":
      if (encounter.elapsed >= THANK_DURATION) enter("DRIVER_ENTERING");
      break;
    case "DRIVER_ENTERING":
      if (encounter.elapsed >= ENTER_DURATION) {
        encounter.served = blocked;
        encounter.cooldown = 6;
        enter(blocked ? "STOPPED" : "DRIVING");
      }
      break;
  }
  return encounter.phase !== "DRIVING" && encounter.phase !== "BRAKING"
    ? true
    : blocked;
}
