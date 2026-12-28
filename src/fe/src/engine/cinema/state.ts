import { sit, stand } from "../seating";
import { create } from "zustand";
import { shows, doors, hosts, nearbySeat, tier, type Seat } from "./layout";
import type { Camera } from "three";
type State = {
  local?: File;
  retry: number;
  room: number;
  panel: string;
  seat?: Seat;
  posture: "SITTING" | "STANDING";
  ticket?: string;
  snack: string;
  playing: boolean;
  movies: typeof shows;
  status: string;
};
export const useCinema = create<State>(() => ({
  posture: "STANDING",
  retry: 0,
  room: -1,
  panel: "",
  snack: "",
  playing: false,
  movies: shows,
  status: "",
}));
export const setCinema = useCinema.setState;
export function cinemaAction(x: number, z: number) {
  const { room, seat, panel } = useCinema.getState();
  if (panel) return "";
  if (seat) return "Stand up";
  if (room >= 0) {
    if ((z > 8.75 && Math.abs(x) < 2) || (z < -7 && Math.abs(x) > 7))
      return "Return to lobby";
    const s = nearbySeat(room, x, z);
    return s
      ? (s.occupied ? "Occupied" : "Sit down") + " — Seat " + s.label
      : "";
  }
  if (z > 7 && Math.abs(x) < 2) return "Exit Building";
  const door = doors.findIndex((a) => Math.abs(x - a) < 1.55);
  if (z < -7 && door >= 0) return "Enter Cinema 0" + (door + 1);
  if (x < -8 && z > 1 && z < 4.6) return "Tickets";
  const host = hosts.find(
    (h) => Math.hypot(x - h.x, z - h.z) < (h.z === -0.95 ? 2.7 : 1.7),
  );
  return host?.role ?? "";
}

export function interact(label: string, camera: Camera) {
  const { room, seat } = useCinema.getState();
  if (seat) {
    stand(camera, seat, 1.62);
    setCinema({ seat: undefined, posture: "STANDING" });
  } else if (label.startsWith("Sit")) {
    const s = nearbySeat(room, camera.position.x, camera.position.z);
    if (
      !s ||
      !sit(camera, s, { x: 0, y: 1.6 + (shows[room].width * 9) / 32, z: -11.4 })
    )
      return;
    setCinema({ seat: s, posture: "SITTING" });
  } else if (label.startsWith("Enter Cinema") || label === "Return to lobby") {
    const next = room < 0 ? Number(label.slice(-1)) - 1 : -1;
    camera.position.set(
      next < 0 ? doors[room] : 0,
      1.62 + (next < 0 ? 0 : tier(8.55)),
      next < 0 ? -6.6 : 8.55,
    );
    camera.rotation.set(0, next < 0 ? Math.PI : 0, 0);
    setCinema({ room: next, local: undefined, playing: false, status: "" });
  } else if (!label.startsWith("Occupied")) setCinema({ panel: label });
}
