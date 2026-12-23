import { useEffect, useState } from "react";
import type { Site } from "../../engine/city";
import { counter } from "../../infrastructure/visits";
import { syncWallet, listen, speak } from "../taxi";
export function Desk({ site }: { site: Site }) {
  const [mic, status] = useState("");
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [text, input] = useState("");
  useEffect(() => {
    setLine("");
    input("");
  }, [site]);
  return (
    <section className="desk">
      <small>
        {site.name} · {site.role}
      </small>
      <h3>{site.staff}</h3>
      <p>{line || "Hi! What can I get you today?"}</p>
      <p>
        {site.item} ·{" "}
        {site.price ? "$" + (site.price / 100).toFixed(2) : "Free"} · 10 XP
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !text.trim()) return;
          setBusy(true);
          try {
            const result = await counter(site.id, text);
            syncWallet(result.ticket);

            setLine(
              result.line +
                (result.reward ? " +10 XP" : "") +
                " · $" +
                (result.ticket.wallet / 100).toFixed(2),
            );
          } catch {
            setLine(
              "The counter is unavailable. Check the server and try again.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <input
          aria-label="Request"
          value={text}
          maxLength={240}
          onChange={(e) => input(e.target.value)}
          placeholder="Could I get…?"
        />
        <button disabled={busy}>
          {busy ? "…" : site.price ? "Buy" : "Ask"}
        </button>
      </form>
      <button disabled={busy} onClick={() => listen(input, status)}>
        Mic
      </button>
      <button onClick={() => speak(line || site.mission)}>Listen</button>
      <small aria-live="polite">{mic}</small>
    </section>
  );
}
