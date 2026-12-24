import { useEffect, useState } from "react";
import { conversation, people, type Person } from "./engine/people";
import { cab } from "./engine/ride";
import { distance } from "./engine/city";
const prompts = [
  ["Hi! How’s your day going?", "Pretty well, thanks! How about you?"],
  [
    "Where’s the café?",
    "Starbucks Coffee is on Maple Street, across from the school.",
  ],
  [
    "Do you have the time?",
    "It’s " +
      new Date().toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }) +
      ".",
  ],
  [
    "Could you help me get a taxi?",
    "Stand by the curb outside a shop and hail a cab.",
  ],
  [
    "Where does Route 2 go?",
    "It runs from the bus stop near the gym to Public Park.",
  ],
  [
    "Where can I take 4-cut photos?",
    "Try Photoism next to The Gioi Di Dong.",
  ],
  [
    "Could I get a slice of pizza?",
    "Try Pizza House, next to the fast food restaurant.",
  ],
  [
    "How much is a ride on the bus?",
    "You can ask about fares at the information center.",
  ],
  [
    "Do you come to the park often?",
    "Most afternoons. I like to sit and read.",
  ],
];
function nearby() {
  if (cab.phase !== "CRUISING" || cab.pickup) return;
  return people
    .filter((p) => !p.riding && !p.crossing && distance(p, cab) < 2.85)
    .sort((a, b) => distance(a, cab) - distance(b, cab))[0];
}
export function StreetTalk() {
  const [near, setNear] = useState<Person>();
  const [speaker, set] = useState<Person | null>(null);
  const [answer, reply] = useState("");
  function close() {
    conversation.person = null;
    set(null);
    reply("");
  }
  useEffect(() => {
    const timer = setInterval(() => setNear(nearby()), 200);
    function key(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.repeat) return;
      if (e.code === "Escape") close();
      if (e.code !== "KeyE") return;
      const p = nearby();
      if (!p || document.querySelector('[role="dialog"]')) return;
      e.stopImmediatePropagation();
      conversation.person = p;
      set(p);
    }
    window.addEventListener("keydown", key, true);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", key, true);
      conversation.person = null;
    };
  }, []);
  if (!speaker)
    return near ? (
      <strong className="talkHint">E · Talk to {near.role}</strong>
    ) : null;
  return (
    <section
      className="streetTalk"
      role="dialog"
      aria-label="Street conversation"
    >
      <button onClick={close} style={{ float: "right" }}>
        Bye!
      </button>
      <strong>{speaker.role}</strong>
      <p aria-live="polite">{answer || "Hello! What’s on your mind?"}</p>
      {prompts.map(([q, a]) => (
        <button key={q} onClick={() => reply(a)}>
          {q}
        </button>
      ))}
    </section>
  );
}
