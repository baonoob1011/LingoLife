import { useState, useEffect } from "react";
import { cab } from "../../engine/ride";
import { taxi } from "../../engine/traffic";
import { TAXI_BRAND } from "../../engine/taxiBrand";
import { useRide, interact, send } from "./service";
import { listen } from "./voice";
function snapshot() {
  return [
    cab.phase,
    cab.pickup?.id,
    cab.atDoor,
    Math.ceil(cab.remaining),
    cab.destination,
    Math.round(taxi.travel - cab.origin),
  ].join("|");
}

export function TaxiPanel() {
  const { busy, notice, ticket, summary, voice, vi, level } = useRide();
  const [, refresh] = useState(snapshot);
  const [text, input] = useState("");
  const [mic, status] = useState("");
  useEffect(() => {
    const timer = setInterval(() => refresh(snapshot()), 180);
    const key = (e: KeyboardEvent) => {
      if (
        !e.repeat &&
        e.code === "KeyE" &&
        !(e.target instanceof HTMLInputElement)
      )
        interact();
    };
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const r = ticket?.ride;
  const phase = cab.phase;
  const chat =
    ["WAITING_FOR_DESTINATION", "DRIVING", "PAYMENT", "BLOCKED"].includes(
      phase,
    ) && cab.inside;
  const idle = phase === "CRUISING";
  const set = useRide.setState;
  if (idle && !summary)
    return (
      <aside className="hail">
        {cab.pickup && (
          <button
            disabled={busy}
            onClick={() =>
              listen((s) => {
                if (/\b(taxi|cab|ride)\b/i.test(s)) interact();
                else status("Try: Taxi, please!");
              }, status)
            }
          >
            Mic
          </button>
        )}
        <button onClick={interact} disabled={busy}>
          E · {cab.pickup ? TAXI_BRAND.hailLabel : TAXI_BRAND.displayName}
        </button>
        {(notice || mic) && <small>{notice || mic}</small>}
      </aside>
    );
  return (
    <aside className="taxi" aria-label={TAXI_BRAND.displayName}>
      <div className="line">
        <strong>
          {summary
            ? "Ride complete"
            : "Maya • " +
              (cab.phase === "WAITING_FOR_DESTINATION"
                ? TAXI_BRAND.displayName
                : cab.destination || TAXI_BRAND.displayName)}
        </strong>
        <span>
          ${ticket ? (ticket.wallet / 100).toFixed(2) : "—"} · {ticket?.xp} XP
        </span>
      </div>
      {summary && r ? (
        <>
          <p>
            +{r.earned} XP · {r.goals.length}/9 · ${(r.fare / 100).toFixed(2)}
          </p>
          <p>{r.goals.join(" · ")}</p>
          <p>{[...new Set(r.words)].join(" · ")}</p>
          {r.examples.map((s, i) => (
            <p key={i}>✓ {s}</p>
          ))}
          {r.tips.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
          <small>Try next time · Could you drop me off by the entrance?</small>
          <button onClick={() => set({ summary: false })}>Done</button>
        </>
      ) : (
        <>
          {cab.remaining > 0.01 && (
            <small>
              {Math.ceil(cab.remaining)} m left · ~
              {Math.ceil(cab.remaining / 4)} s{" "}
              {cab.inside
                ? " · " + Math.round(taxi.travel - cab.origin) + " m traveled"
                : ""}{" "}
              {phase === "BLOCKED" ? "Waiting for traffic" : ""}
            </small>
          )}
          <p aria-live="polite">
            {notice || r?.reply}
            {vi && !notice && <small>{r?.translation}</small>}
          </p>
          {phase === "WAITING_FOR_PASSENGER" && (
            <button onClick={interact} disabled={!cab.atDoor}>
              E · {cab.atDoor ? TAXI_BRAND.enterLabel : "Approach rear door"}
            </button>
          )}
          {!cab.inside &&
            ["WAITING_FOR_PASSENGER", "PICKING_UP", "BLOCKED"].includes(
              phase,
            ) && (
              <button disabled={busy} onClick={() => send("CANCEL")}>
                Cancel
              </button>
            )}
          {chat && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (text.trim() && !busy) {
                    send("SAY", text);
                    input("");
                  }
                }}
              >
                <input
                  maxLength={300}
                  placeholder="Speak to Maya…"
                  aria-label="Message"
                  value={text}
                  onChange={(e) => input(e.target.value)}
                />
                <button disabled={busy}>{busy ? "…" : "Send"}</button>
              </form>
              <div className="line">
                <button
                  disabled={busy}
                  onClick={() => listen((s) => send("SAY", s), status)}
                >
                  Mic
                </button>
                <button
                  onClick={() => {
                    if (voice) window.speechSynthesis?.cancel();
                    set({ voice: !voice });
                  }}
                >
                  {voice ? "Mute" : "Voice"}
                </button>
                <button aria-pressed={vi} onClick={() => set({ vi: !vi })}>
                  VI
                </button>
                <select
                  aria-label="English level"
                  value={level}
                  onChange={(e) => set({ level: e.target.value })}
                >
                  {["A1", "A2", "B1", "B2", "C1", "C2"].map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </div>
              <small>
                {mic ||
                  (r?.source === "offline"
                    ? "AI offline · route commands available"
                    : phase === "PAYMENT"
                      ? "Pay by cash or card • virtual USD"
                      : "Drag to look around · Ask for a stop or the fare")}
              </small>
            </>
          )}
        </>
      )}
    </aside>
  );
}
