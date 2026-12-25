import { useEffect, useState } from "react";
import { usePortal } from "../../engine/Portals";
import type { Building } from "../../engine/buildings";
import { speak, stopSpeaking, listen } from "../taxi";
import { Desk } from "./Desk";

type Lesson = [string, RegExp, string, RegExp, string];

const lessons: Record<string, Lesson> = {
  market: [
    "Which item are you looking for?",
    /\b(apple|pear|orange)s?\b/i,
    "How many would you like?",
    /\b([1-9]\d?|one|two|three|four|five|six|dozen)\b/i,
    "Here you are. The register is by the entrance.",
  ],
  home: [
    "Hi, I just moved in next door. What's your name?",
    /\b(i am|i'm|name is|call me) .+/i,
    "Would you like to meet for coffee?",
    /\b(yes|sure|great|no|sorry|love to)\b/i,
    "Thanks for the chat. See you around!",
  ],
  library: [
    "What would you like to borrow?",
    /\b(book|novel|magazine|dictionary)s?\b/i,
    "Do you have a library card?",
    /\b(yes|no|have|don't|do)\b/i,
    "Please visit the circulation desk for checkout or registration.",
  ],
  school: [
    "Welcome! Which language are you studying?",
    /\benglish\b/i,
    "What would you like to practice?",
    /\b(speaking|writing|reading|listening|grammar|conversation)\b/i,
    "Let's work on that in class today.",
  ],
  diner: [
    "Welcome! A table for how many?",
    /\b([1-8]|one|two|three|four|five|six|seven|eight)\b/i,
    "Would you prefer a booth or a table?",
    /\b(booth|table)\b/i,
    "Right this way. I'll bring your menus.",
  ],
};

function BasicPractice({ building }: { building: Building }) {
  const [step, advance] = useState(0);
  const [text, input] = useState("");
  const [status, report] = useState("");
  const [voice, toggle] = useState(true);
  const lesson = lessons[building.id];
  const line = lesson?.[step * 2] as string | undefined;

  useEffect(() => {
    if (voice && line) speak(line);
    return () => stopSpeaking();
  }, [voice, line]);

  function answer(s: string) {
    if (!lesson || step >= 2) return;
    if ((lesson[step * 2 + 1] as RegExp).test(s)) {
      advance(step + 1);
      report("");
      input("");
    } else {
      input(s);
      report("Could you say that another way?");
    }
  }

  return (
    <section className="desk">
      <small>
        {building.name} · {building.room!.role}
      </small>
      <h3>{line}</h3>
      {step < 2 ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            answer(text);
          }}
        >
          <input
            aria-label="Reply"
            value={text}
            onChange={(e) => input(e.target.value)}
            maxLength={240}
            placeholder="Reply in English"
          />
          <button>Send</button>
          <button type="button" onClick={() => listen(answer, report)}>
            Mic
          </button>
        </form>
      ) : (
        <button onClick={() => advance(0)}>Practice again</button>
      )}
      <p aria-live="polite">{status}</p>
      <button onClick={() => toggle(!voice)}>
        Voice {voice ? "on" : "off"}
      </button>
    </section>
  );
}

export function Practice({ building }: { building: Building }) {
  if (building.id === "cafe") return null;

  return (
    <div className="practice" role="dialog" aria-label={building.name}>
      <button
        className="leave"
        onClick={() => {
          stopSpeaking();
          usePortal.setState({ talking: false });
        }}
      >
        Close · Esc
      </button>
      {building.site ? (
        <Desk site={building.site} />
      ) : (
        <BasicPractice building={building} />
      )}
    </div>
  );
}
