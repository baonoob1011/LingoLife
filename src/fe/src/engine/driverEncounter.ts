export const driverLine =
  "Excuse me, could you please move? I need to get through.";

export type DriverPhase =
  | "DRIVING"
  | "BRAKING"
  | "STOPPED"
  | "DRIVER_EXITING"
  | "TALKING"
  | "WAITING_CLEAR"
  | "DRIVER_ENTERING";

type Encounter = {
  phase: DriverPhase;
  elapsed: number;
  cooldown: number;
  served: boolean;
};
export const encounters: Encounter[] = [];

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
    });
  encounter.elapsed += dt;
  encounter.cooldown = Math.max(0, encounter.cooldown - dt);
  const dx = playerX - car.x;
  const dz = playerZ - car.z;
  const forward = dx * Math.cos(car.yaw) - dz * Math.sin(car.yaw);
  const side = Math.abs(dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw));
  const blocked =
    enabled &&
    forward > 0 &&
    forward < (encounter.phase === "DRIVING" ? 6 : 6.5) &&
    side < (car.kind === "bus" ? 1.9 : 1.5);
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
      else if (encounter.elapsed > 0.45 && !encounter.served)
        enter("DRIVER_EXITING");
      break;
    case "DRIVER_EXITING":
      if (encounter.elapsed >= 2) enter("TALKING");
      break;
    case "TALKING":
      if (encounter.elapsed >= 4) enter("WAITING_CLEAR");
      break;
    case "WAITING_CLEAR":
      if (!blocked || encounter.elapsed >= 12) enter("DRIVER_ENTERING");
      break;
    case "DRIVER_ENTERING":
      if (encounter.elapsed >= 2) {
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
