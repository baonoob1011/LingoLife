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

export type Encounter = {
  phase: DriverPhase;
  elapsed: number;
  cooldown: number;
  served: boolean;
  playerX: number;
  playerZ: number;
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
