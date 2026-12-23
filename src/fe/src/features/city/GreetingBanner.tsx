import { useEffect, useState } from "react";
import { usePortal } from "../../engine/Portals";
import { speak, stopSpeaking } from "../taxi";
import { baristaPersona, cafeGreeting } from "./lessons";

export function GreetingBanner({
  buildingId,
  time,
}: {
  buildingId: string;
  time: string;
}) {
  const talking = usePortal((s) => s.talking);
  const [visible, setVisible] = useState(false);
  const [showVi, setShowVi] = useState(true);
  const [greeting] = useState(() =>
    buildingId === "cafe" ? cafeGreeting(time) : null,
  );

  useEffect(() => {
    if (!greeting) return;
    let hideTimer = 0;
    const speakTimer = window.setTimeout(() => {
      if (usePortal.getState().talking) return;
      setVisible(true);
      usePortal.setState({ greeting: true });
      speak(greeting.en, { gender: baristaPersona.gender, rate: 0.96 });
      hideTimer = window.setTimeout(() => {
        setVisible(false);
        usePortal.setState({ greeting: false });
      }, 6500);
    }, 280);

    return () => {
      window.clearTimeout(speakTimer);
      window.clearTimeout(hideTimer);
      usePortal.setState({ greeting: false });
      stopSpeaking();
    };
  }, [greeting]);

  useEffect(() => {
    if (talking) setVisible(false);
  }, [talking]);

  if (!greeting || !visible || talking) return null;

  return (
    <div className="greeting" role="status" aria-live="polite">
      <div className="greetingHead">
        <strong>
          {baristaPersona.name} · {baristaPersona.role}
        </strong>
        <div className="greetingActions">
          <button
            type="button"
            onClick={() =>
              speak(greeting.en, { gender: baristaPersona.gender, rate: 0.96 })
            }
          >
            Replay
          </button>
          <button
            type="button"
            aria-pressed={showVi}
            onClick={() => setShowVi((v) => !v)}
          >
            VI
          </button>
          <button
            type="button"
            onClick={() => {
              setVisible(false);
              usePortal.setState({ greeting: false });
              stopSpeaking();
            }}
          >
            ×
          </button>
        </div>
      </div>
      <p className="greetingEn">{greeting.en}</p>
      {showVi && <p className="greetingVi">{greeting.vi}</p>}
    </div>
  );
}
