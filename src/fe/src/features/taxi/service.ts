import { create } from "zustand";
import { request, type Ticket } from "../../infrastructure/taxiApi";
import { cab } from "../../engine/ride";
import { taxi } from "../../engine/traffic";
import { enable, sound } from "../../engine/sound";
import { speak } from "./voice";
type State = {
  ticket?: Ticket;
  busy: boolean;
  notice: string;
  level: string;
  voice: boolean;
  vi: boolean;
  summary: boolean;
};
export const useRide = create<State>(() => ({
  busy: false,
  notice: "",
  level: "A2",
  voice: true,
  vi: false,
  summary: false,
}));
const set = useRide.setState;
export function syncWallet(ticket: Ticket) {
  set({ ticket });
}

function apply(result: Ticket) {
  const r = result.ride;
  if (r.action === "HAIL") {
    cab.origin = -1;
    cab.move("REQUESTED");
    cab.dispatch(r.target);
    cab.move("PICKING_UP");
  } else if (
    r.action === "START_TRIP" ||
    r.action === "CHANGE_DESTINATION" ||
    r.action === "STOP_VEHICLE"
  ) {
    if (cab.phase !== "WAITING_FOR_DESTINATION") cab.move("REROUTING");
    else cab.origin = taxi.travel;
    cab.dispatch(r.target);
    cab.move("DRIVING");
  } else if (r.action === "ARRIVE") cab.move("PAYMENT");
  else if (r.action === "COMPLETE_PAYMENT") {
    cab.look = 0;
    cab.pitch = 0;
    sound();
    cab.move("EXITING");
  } else if (r.action === "EXIT_VEHICLE") {
    cab.release();
    set({ summary: true });
  }
}
let queue = Promise.resolve();
export function send(event: string, text = "") {
  if (event === "GREET") {
    const notice = "Hi! Come to the rear passenger door.";
    set({ notice });
    if (useRide.getState().voice) speak(notice);
    return;
  }
  if (useRide.getState().busy && ["SAY", "HAIL", "CANCEL"].includes(event))
    return;
  set({ busy: true, notice: "" });
  const meters = Math.max(0, taxi.travel - cab.origin);
  queue = queue
    .then(async () => {
      let { ticket } = useRide.getState();
      const post = (revision: number, action: string, line: string) =>
        request(action, {
          revision,
          event: action,
          text: line,
          level: useRide.getState().level,
          meters,
          next: cab.next.id,
        });
      if (!ticket) {
        ticket = await request();
        if (ticket.ride.phase !== "IDLE")
          ticket = await post(
            ticket.revision,
            ticket.ride.phase === "EXITING" ? "EXIT" : "CANCEL",
            "",
          );
      }
      const result = await post(
        ticket.revision,
        event,
        event === "ARRIVE" ? cab.destination : text,
      );
      if (result.ride.action === "REQUEST_ARRIVAL_TIME" && cab.remaining > 0) {
        result.ride.reply =
          "My estimate is about " +
          Math.ceil(cab.remaining / 4) +
          " seconds, depending on traffic.";
        result.ride.translation =
          "Dự kiến khoảng " +
          Math.ceil(cab.remaining / 4) +
          " giây, tùy tình hình giao thông.";
      }
      if (event === "CANCEL") {
        cab.move("CANCELLED");
        cab.release();
      } else apply(result);
      set({ ticket: result, summary: event === "EXIT" });
      const reply = result.ride.reply;
      if (reply && useRide.getState().voice) speak(reply);
    })
    .catch(() => {
      set({
        notice: "Taxi unavailable. Check the server and reload to reconnect.",
      });
    })
    .finally(() => set({ busy: false }));
}

export function interact() {
  enable();
  if (useRide.getState().busy) return;
  if (cab.phase === "CRUISING") {
    if (cab.pickup) send("HAIL", cab.pickup.id);
    else
      set({
        notice: "Stand on the sidewalk in front of an entrance, then press E.",
      });
  } else if (cab.phase === "WAITING_FOR_PASSENGER" && cab.atDoor) {
    cab.look = 0;
    cab.pitch = 0;
    cab.move("BOARDING");
    set({ notice: "Watch your step." });
  }
}
