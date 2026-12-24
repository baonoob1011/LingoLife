import { useEffect, useState } from "react";
import {
  cancelGrabBikeRide,
  getActiveGrabBike,
  nearestAvailableGrabBike,
  openGrabBikeDialog,
  payAndExitGrabBike,
  putOnGrabBikeHelmet,
  selectGrabBikeDestination,
  startGrabBikeRide,
  stopGrabBikeNow,
  useGrabBike,
} from "../../engine/grabBike";
import { GRAB_BIKE_BRAND, formatVnd } from "../../engine/grabBikeBrand";
import { playerPose } from "../../engine/map/mapRuntime";
import { listen, speak } from "../taxi/voice";
import {
  listGrabBikeDestinations,
  processGrabBikeUtterance,
  type ChatLine,
} from "./service";
import "./grabbike.css";

const destinations = listGrabBikeDestinations();

export function GrabBikePanel() {
  const {
    dialogOpen,
    nearbyBikeId,
    rideState,
    helmetOn,
    destinationId,
    fareVnd,
    remainingMeters,
  } = useGrabBike();
  const [input, setInput] = useState("");
  const [showVi, setShowVi] = useState(true);
  const [messages, setMessages] = useState<ChatLine[]>([]);

  const activeBike = getActiveGrabBike();

  // Open GrabBike dialog when pressing [E] near an available GrabBike!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape" && useGrabBike.getState().dialogOpen) {
        if (useGrabBike.getState().rideState === "WAITING_FOR_PASSENGER") {
          cancelGrabBikeRide();
        }
        return;
      }
      if (
        e.code !== "KeyE" ||
        e.repeat ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        useGrabBike.getState().dialogOpen
      ) {
        return;
      }
      const bike = nearestAvailableGrabBike(playerPose.x, playerPose.z);
      if (!bike) return;
      e.stopImmediatePropagation();
      if (openGrabBikeDialog(bike)) {
        const greet: ChatLine = {
          role: "driver",
          en: `Hello! I'm ${bike.driverName} from GrabBike (${bike.plate}). Where would you like to go?`,
          vi: `Xin chào! Mình là ${bike.driverName}, tài xế GrabBike (${bike.plate}). Bạn muốn đi đâu?`,
        };
        setMessages([greet]);
        speak(greet.en);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Announce arrival automatically
  useEffect(() => {
    if (rideState === "ARRIVED" && activeBike) {
      const line: ChatLine = {
        role: "driver",
        en: `We've arrived at ${activeBike.destinationName || "your stop"}! The fare is ${formatVnd(activeBike.fareVnd)}.`,
        vi: `Đến ${activeBike.destinationName || "điểm dừng"} rồi! Tiền xe là ${formatVnd(activeBike.fareVnd)}.`,
      };
      setMessages((m) => [...m, line]);
      speak(line.en);
    }
  }, [rideState, activeBike]);

  const sendLine = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reply = processGrabBikeUtterance(trimmed);
    setMessages((m) => [...m, { role: "player", en: trimmed }, reply]);
    speak(reply.en);
    setInput("");
  };

  if (!dialogOpen) {
    if (!nearbyBikeId) return null;
    return (
      <div className="gb-toast" role="status">
        <img
          src={GRAB_BIKE_BRAND.assets.logoWhitePng}
          alt="Grab"
          className="gb-toast-logo"
        />
        <span>[E] Talk to GrabBike Driver</span>
      </div>
    );
  }

  return (
    <>
      {helmetOn &&
        (rideState === "PASSENGER_BOARDING" ||
          rideState === "IN_TRANSIT" ||
          rideState === "ARRIVED") && <div className="gb-helmet-visor" />}

      <aside className="gb-panel" role="dialog" aria-label="GrabBike Ride">
        <div className="gb-header">
          <img
            src={GRAB_BIKE_BRAND.assets.logoWhitePng}
            alt="Grab"
            className="gb-logo"
          />
          <div className="gb-meta">
            <strong>
              GrabBike · {activeBike?.driverName} ({activeBike?.plate})
            </strong>
            <span className="gb-badge">{rideState.replace(/_/g, " ")}</span>
          </div>
          <button
            type="button"
            className="gb-vi-btn"
            onClick={() => setShowVi((v) => !v)}
          >
            {showVi ? "VI ✓" : "VI"}
          </button>
        </div>

        <div className="gb-controls">
          <select
            aria-label="Destination"
            value={destinationId}
            onChange={(e) => {
              const opt = destinations.find((d) => d.id === e.target.value);
              if (!opt) return;
              const res = selectGrabBikeDestination(opt.id, opt.name);
              if (res) {
                const reply: ChatLine = {
                  role: "driver",
                  en: `Sure, ${opt.name}! The fare is ${formatVnd(res.fareVnd)}. Please put on your helmet.`,
                  vi: `Được rồi, đi ${opt.name}! Giá cước là ${formatVnd(res.fareVnd)}. Bạn đội mũ bảo hiểm nhé.`,
                };
                setMessages((m) => [
                  ...m,
                  { role: "player", en: `I'd like to go to ${opt.name}.` },
                  reply,
                ]);
                speak(reply.en);
              }
            }}
          >
            <option value="">Select destination…</option>
            {destinations.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <div className="gb-actions">
            {!helmetOn && rideState === "WAITING_FOR_PASSENGER" && (
              <button
                type="button"
                className="gb-btn-secondary"
                onClick={() => {
                  putOnGrabBikeHelmet();
                  sendLine("I put on my helmet.");
                }}
              >
                🪖 Put on Helmet
              </button>
            )}
            {rideState === "WAITING_FOR_PASSENGER" && destinationId && (
              <button
                type="button"
                className="gb-btn-primary"
                onClick={() => {
                  startGrabBikeRide();
                  setMessages((m) => [
                    ...m,
                    { role: "player", en: "Okay, let's go!" },
                    {
                      role: "driver",
                      en: `Hold on tight! Heading to ${activeBike?.destinationName}.`,
                      vi: `Bám chắc nhé! Xuất phát tới ${activeBike?.destinationName}.`,
                    },
                  ]);
                }}
              >
                🛵 Start Ride ({formatVnd(fareVnd)})
              </button>
            )}
            {rideState === "IN_TRANSIT" && (
              <button
                type="button"
                className="gb-btn-secondary"
                onClick={() => stopGrabBikeNow()}
              >
                ✋ Stop Here ({Math.round(remainingMeters)}m left)
              </button>
            )}
            {rideState === "ARRIVED" && (
              <button
                type="button"
                className="gb-btn-primary"
                onClick={() => payAndExitGrabBike()}
              >
                💵 Pay {formatVnd(fareVnd)} & Exit
              </button>
            )}
            {rideState !== "ARRIVED" && (
              <button
                type="button"
                className="gb-btn-cancel"
                onClick={() => cancelGrabBikeRide()}
              >
                Cancel
              </button>
            )}
          </div>
        </div>

        <div className="gb-log">
          {messages.map((m, i) => (
            <div key={i} className={`gb-msg gb-${m.role}`}>
              <div>{m.en}</div>
              {showVi && m.vi && <small>{m.vi}</small>}
            </div>
          ))}
        </div>

        <form
          className="gb-form"
          onSubmit={(e) => {
            e.preventDefault();
            sendLine(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Say: How much is the ride? / Let's go…"
          />
          <button
            type="button"
            className="gb-btn-secondary"
            onClick={() => {
              listen(
                (heard) => sendLine(heard),
                () => undefined,
              );
            }}
          >
            🎤
          </button>
          <button type="submit" className="gb-btn-primary">
            Send
          </button>
        </form>
      </aside>
    </>
  );
}
