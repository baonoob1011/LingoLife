import {
  ahead,
  stops,
  stop,
  taxi,
  length,
  dispatchCity,
  releaseCity,
} from "./traffic";
import { grid, distance } from "./city";
export type Phase =
  | "IDLE"
  | "CRUISING"
  | "REQUESTED"
  | "PICKING_UP"
  | "WAITING_FOR_PASSENGER"
  | "BOARDING"
  | "WAITING_FOR_DESTINATION"
  | "DRIVING"
  | "ARRIVED"
  | "PAYMENT"
  | "EXITING"
  | "AVAILABLE"
  | "BLOCKED"
  | "REROUTING"
  | "CANCELLED"
  | "OUT_OF_SERVICE";
const allowed: Record<Phase, Phase[]> = {
  IDLE: ["CRUISING"],
  CRUISING: ["REQUESTED", "OUT_OF_SERVICE"],
  REQUESTED: ["PICKING_UP", "CANCELLED"],
  PICKING_UP: ["WAITING_FOR_PASSENGER", "BLOCKED", "CANCELLED"],
  WAITING_FOR_PASSENGER: ["BOARDING", "CANCELLED"],
  BOARDING: ["WAITING_FOR_DESTINATION"],
  WAITING_FOR_DESTINATION: ["DRIVING"],
  DRIVING: ["ARRIVED", "BLOCKED", "REROUTING"],
  ARRIVED: ["PAYMENT"],
  PAYMENT: ["EXITING"],
  EXITING: ["AVAILABLE"],
  AVAILABLE: ["CRUISING"],
  BLOCKED: ["DRIVING", "PICKING_UP", "REROUTING", "CANCELLED"],
  REROUTING: ["DRIVING"],
  CANCELLED: ["CRUISING"],
  OUT_OF_SERVICE: ["CRUISING"],
};
export class Cab {
  phase: Phase = "IDLE";
  target: number | null = null;
  destination = "";
  origin = 0;
  anim = 0;
  door = 0;
  stalled = 0;
  x = 0;
  z = -1;
  look = 0;
  pitch = 0;
  get remaining() {
    return Math.max(0, (this.target ?? taxi.travel) - taxi.travel);
  }
  get inside() {
    return (
      [
        "BOARDING",
        "WAITING_FOR_DESTINATION",
        "DRIVING",
        "REROUTING",
        "ARRIVED",
        "PAYMENT",
        "EXITING",
      ].includes(this.phase) ||
      (this.phase === "BLOCKED" && this.origin >= 0)
    );
  }
  get pickup() {
    return stops.find(
      (s) =>
        Math.abs(s.x - this.x) < 3 &&
        Math.abs(s.z - this.z) < 1.05 &&
        (this.z - Math.round(this.z / grid.depth) * grid.depth) * s.side >=
          grid.pickup - 0.16,
    );
  }
  get next() {
    return stops
      .map((s) => ({
        ...s,
        d:
          Math.abs(taxi.x) < 21 && Math.abs(taxi.z) < 4 && s.node >= 0
            ? ahead(taxi.node, s.node)
            : distance(taxi, s),
      }))
      .filter((s) => s.d > 6)
      .sort((a, b) => a.d - b.d)[0];
  }
  get atDoor() {
    return (
      Math.hypot(
        this.x - taxi.x + 0.6 * Math.cos(taxi.yaw),
        this.z - taxi.z - 1.55 * Math.cos(taxi.yaw),
      ) < 1.55 && Math.abs(this.z) > grid.radius
    );
  }
  move(to: Phase) {
    if (!allowed[this.phase].includes(to)) throw Error(this.phase + " → " + to);
    this.phase = to;
    this.anim = 0;
    this.stalled = 0;
  }
  dispatch(id: string) {
    const cityTarget = dispatchCity(id);
    if (cityTarget !== null) {
      this.target = cityTarget;
      this.destination = id;
      return;
    }
    const distance = ahead(taxi.node, stop(id).node);
    this.destination = id;
    this.target =
      taxi.travel +
      distance +
      (distance < Math.max(0.5, (taxi.speed * taxi.speed) / 5) ? length : 0);
  }
  release() {
    releaseCity();
    this.target = null;
    this.destination = "";
    this.door = 0;
    this.move("CRUISING");
  }
}
export const cab = new Cab();
cab.move("CRUISING");
