import { enableSound } from "../../engine/cinema/media";
import { CINEMA_BRAND } from "../../engine/cinema/cinemaBrand";
import { useState } from "react";
import { setCinema, useCinema } from "../../engine/cinema/state";
import { hosts, seats } from "../../engine/cinema/layout";
import { speak, listen, syncWallet } from "../taxi";
import { counter } from "../../infrastructure/visits";
import { Remote } from "./Remote";
import "./cinema.css";
function Desk({ role }: { role: string }) {
  const { movies, ticket } = useCinema();
  const sale = role === "Tickets" || role === "Ticket seller";
  const [room, select] = useState(0);
  const [seat, pick] = useState("D5");
  const [line, reply] = useState(
    hosts.find((h) => h.role === role)?.line ?? "Choose your show and seat.",
  );
  const [text, input] = useState("");
  const [mic, report] = useState("");
  const [busy, wait] = useState(false);
  function answer() {
    const t = text.trim();
    if (!t) return;
    input("");
    if (/caption|subtitl|english/i.test(t))
      return reply(
        "Press P and select English CC. Availability depends on the film.",
      );
    if (/where|find|which way|is this/i.test(t)) {
      const n = t.match(/0?([123])\b/)?.[1] ?? ticket?.[0] ?? "2";
      return reply(
        /seat|[a-h]\d/i.test(t)
          ? "Look for the row letter, then count from left to right. " +
              (ticket ?? "")
          : "Cinema 0" +
              n +
              " is " +
              ["on your left.", "straight ahead.", "on your right."][
                Number(n) - 1
              ],
      );
    }
    if (sale) {
      if (/middle|back|front/i.test(t)) {
        pick(
          /back/i.test(t)
            ? (seats[room]
                .slice()
                .reverse()
                .find((s) => s.number === 5 && !s.occupied)?.label ?? seat)
            : /front/i.test(t)
              ? "A5"
              : "D5",
        );
        return reply("Please confirm your seat below. One seat per player.");
      }
      select(
        /evening|sintel|premium|18:30/i.test(t)
          ? 1
          : /steel|grand|21:00/i.test(t)
            ? 2
            : 0,
      );
      return reply("Would you prefer seats in the front or the back?");
    }
    if (role === "Popcorn seller")
      return reply(
        "A popcorn and a drink are included with your ticket. Shall I get them ready?",
      );
    reply(
      role === "Moviegoer"
        ? /enjoy|great|love|good/i.test(t)
          ? "Me too! What was your favorite scene?"
          : "What would you change about the ending?"
        : "The three auditoriums are at the far end. Ask me about seats or captions.",
    );
  }
  async function buy() {
    if (busy) return;
    wait(true);
    try {
      const result = await counter(
        "cinema",
        "I would like a movie ticket, please.",
      );
      syncWallet(result.ticket);
      if (result.success) setCinema({ ticket: room + 1 + " · " + seat });
      reply(
        result.line +
          (result.reward ? " +10 XP" : "") +
          " · $" +
          (result.ticket.wallet / 100).toFixed(2),
      );
    } catch {
      reply(
        "Ticket service unavailable. Please retry. You can still explore the theater.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h2>{role}</h2>
      <p aria-live="polite">{line}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          answer();
        }}
      >
        <input
          aria-label="Say something"
          placeholder="Speak or type in English"
          value={text}
          maxLength={240}
          onChange={(e) => input(e.target.value)}
        />
        <button>Send</button>
      </form>
      <button onClick={() => listen(input, report)}>Mic</button>
      <button onClick={() => speak(line)}>Listen</button> {mic}
      {sale && (
        <>
          <p>Now showing · $9 · first purchase earns 10 XP</p>
          <select
            disabled={busy}
            aria-label="Show"
            value={room}
            onChange={(e) => select(+e.target.value)}
          >
            {movies.map((m, i) => (
              <option key={i} value={i}>
                {m.time} · {m.title}
              </option>
            ))}
          </select>
          <select
            disabled={busy}
            aria-label="Seat"
            value={seat}
            onChange={(e) => pick(e.target.value)}
          >
            {seats[room].map((s) => (
              <option key={s.id} disabled={s.occupied}>
                {s.label}
              </option>
            ))}
          </select>
          <button disabled={busy} onClick={buy}>
            {busy ? "Processing…" : ticket ? "Change booking" : "Buy ticket"}
          </button>
        </>
      )}
      {role === "Popcorn seller" && (
        <button
          onClick={() => {
            if (!ticket) return reply("Please collect a ticket first.");
            setCinema({ snack: "Popcorn + cola" });
            reply("Here you go! Enjoy the show.");
          }}
        >
          Collect popcorn + cola
        </button>
      )}
    </>
  );
}

export default function CinemaUI() {
  const { panel, room, ticket, snack, local, movies, playing, status } =
    useCinema();
  return (
    <>
      {playing && status === "Enable sound" && (
        <button className="bill" onClick={enableSound}>
          Enable sound
        </button>
      )}
      {!playing && (
        <div className="bill">
          {room < 0
            ? CINEMA_BRAND.displayName
            : (local?.name ?? movies[room].title) + " · " + status}
          {ticket && "   /   0" + ticket} {snack}
        </div>
      )}
      {room >= 0 && (
        <button
          className="remote"
          onClick={() => setCinema({ panel: panel ? "" : "Remote" })}
        >
          P · Remote
        </button>
      )}
      {panel && (
        <section className="cinemaPanel" role="dialog" aria-label={panel}>
          <button
            style={{ float: "right" }}
            onClick={() => setCinema({ panel: "" })}
          >
            Esc ×
          </button>
          {panel === "Remote" ? <Remote /> : <Desk role={panel} />}
        </section>
      )}
    </>
  );
}
